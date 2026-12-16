use serde::{Deserialize, Serialize};
use std::ffi::c_void;
use std::time::{SystemTime, UNIX_EPOCH};
use windows::Win32::Networking::WinHttp::{
    INTERNET_DEFAULT_HTTPS_PORT, WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, WINHTTP_FLAG_SECURE,
    WINHTTP_QUERY_FLAG_NUMBER, WINHTTP_QUERY_STATUS_CODE, WinHttpCloseHandle, WinHttpConnect,
    WinHttpOpen, WinHttpOpenRequest, WinHttpQueryDataAvailable, WinHttpQueryHeaders,
    WinHttpReadData, WinHttpReceiveResponse, WinHttpSendRequest, WinHttpSetTimeouts,
};
use windows::core::PCWSTR;

const GITHUB_API_HOST: &str = "api.github.com";
const GITHUB_RELEASES_API_PATH: &str = "/repos/Kolya-YT/NadaEQ-RU/releases/latest";
pub const DEFAULT_RELEASES_URL: &str = "https://github.com/Kolya-YT/NadaEQ-RU/releases";
const MAX_RESPONSE_BYTES: usize = 512 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: Option<String>,
    pub release_name: Option<String>,
    pub update_available: bool,
    pub release_url: String,
    pub download_url: Option<String>,
    pub asset_name: Option<String>,
    pub asset_size_bytes: Option<u64>,
    pub release_notes: Option<String>,
    pub published_at: Option<String>,
    pub checked_at_unix: u64,
    pub error: Option<String>,
}

#[derive(Debug, Deserialize)]
struct GitHubRelease {
    tag_name: String,
    name: Option<String>,
    html_url: String,
    body: Option<String>,
    published_at: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Debug, Deserialize)]
struct GitHubAsset {
    name: String,
    browser_download_url: String,
    #[serde(default)]
    size: u64,
}

struct WinHttpHandle(*mut c_void);

impl Drop for WinHttpHandle {
    fn drop(&mut self) {
        if !self.0.is_null() {
            unsafe {
                let _ = WinHttpCloseHandle(self.0);
            }
        }
    }
}

fn to_wide_null(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn unix_now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Parse a semantic version string (e.g. `"v1.3.2"`, `"1.3.2-rc.1+build"`).
/// Returns `(major, minor, patch, prerelease)`.
pub fn parse_semver(tag: &str) -> Option<(u64, u64, u64, Option<String>)> {
    let trimmed = tag.trim().trim_start_matches(['v', 'V']);
    if trimmed.is_empty() {
        return None;
    }
    let without_build = trimmed.split('+').next().unwrap_or(trimmed);
    let (core, pre) = match without_build.split_once('-') {
        Some((c, p)) if !p.is_empty() => (c, Some(p.to_string())),
        Some((c, _)) => (c, None),
        None => (without_build, None),
    };
    let mut parts = core.split('.');
    let major: u64 = parts.next()?.parse().ok()?;
    let minor: u64 = parts.next()?.parse().ok()?;
    let patch: u64 = match parts.next() {
        Some(p) if !p.is_empty() => p.parse().ok()?,
        _ => 0,
    };
    Some((major, minor, patch, pre))
}

/// Returns `true` if `latest_tag` represents a newer stable release than `current`.
pub fn is_newer_version(current: &str, latest_tag: &str) -> bool {
    let Some((cmaj, cmin, cpat, cpre)) = parse_semver(current) else {
        return false;
    };
    let Some((lmaj, lmin, lpat, lpre)) = parse_semver(latest_tag) else {
        return false;
    };
    if lpre.is_some() {
        return false;
    }
    match (lmaj, lmin, lpat).cmp(&(cmaj, cmin, cpat)) {
        std::cmp::Ordering::Greater => true,
        std::cmp::Ordering::Less => false,
        std::cmp::Ordering::Equal => cpre.is_some(),
    }
}

fn select_installer_asset(assets: &[GitHubAsset]) -> Option<&GitHubAsset> {
    assets
        .iter()
        .find(|a| {
            let lower = a.name.to_ascii_lowercase();
            lower.ends_with(".exe") && lower.contains("setup")
        })
        .or_else(|| {
            assets
                .iter()
                .find(|a| a.name.to_ascii_lowercase().ends_with(".exe"))
        })
}

fn parse_release_payload(current_version: &str, body_bytes: &[u8]) -> Result<UpdateCheckResult, String> {
    let release: GitHubRelease = serde_json::from_slice(body_bytes)
        .map_err(|e| format!("Invalid GitHub release JSON: {e}"))?;
    let clean_latest = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();
    let update_available =
        !release.draft && !release.prerelease && is_newer_version(current_version, &release.tag_name);
    let asset = select_installer_asset(&release.assets);

    Ok(UpdateCheckResult {
        current_version: current_version.to_string(),
        latest_version: Some(clean_latest),
        release_name: release.name.filter(|s| !s.trim().is_empty()),
        update_available,
        release_url: if release.html_url.starts_with("https://github.com/Kolya-YT/NadaEQ-RU/releases/tag/") {
            release.html_url
        } else {
            DEFAULT_RELEASES_URL.to_string()
        },
        download_url: asset.map(|a| a.browser_download_url.clone()),
        asset_name: asset.map(|a| a.name.clone()),
        asset_size_bytes: asset.map(|a| a.size),
        release_notes: release.body.filter(|s| !s.trim().is_empty()),
        published_at: release.published_at,
        checked_at_unix: unix_now_secs(),
        error: None,
    })
}

fn winhttp_https_get(host: &str, path: &str, user_agent: &str) -> Result<(u32, Vec<u8>), String> {
    let ua_w = to_wide_null(user_agent);
    let host_w = to_wide_null(host);
    let method_w = to_wide_null("GET");
    let path_w = to_wide_null(path);
    // CRITICAL: WinHttpSendRequest takes Option<&[u16]> and passes slice.len() as dwHeadersLength,
    // so omit any trailing NUL terminator here.
    let headers_w: Vec<u16> = "Accept: application/vnd.github+json\r\nX-GitHub-Api-Version: 2022-11-28\r\n"
        .encode_utf16()
        .collect();

    unsafe {
        let session = WinHttpHandle(WinHttpOpen(
            PCWSTR(ua_w.as_ptr()),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            PCWSTR::null(),
            PCWSTR::null(),
            0,
        ));
        if session.0.is_null() {
            return Err("WinHttpOpen failed".into());
        }
        let _ = WinHttpSetTimeouts(session.0, 5000, 6000, 6000, 8000);

        let connect = WinHttpHandle(WinHttpConnect(
            session.0,
            PCWSTR(host_w.as_ptr()),
            INTERNET_DEFAULT_HTTPS_PORT,
            0,
        ));
        if connect.0.is_null() {
            return Err("WinHttpConnect failed".into());
        }

        let request = WinHttpHandle(WinHttpOpenRequest(
            connect.0,
            PCWSTR(method_w.as_ptr()),
            PCWSTR(path_w.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            std::ptr::null(),
            WINHTTP_FLAG_SECURE,
        ));
        if request.0.is_null() {
            return Err("WinHttpOpenRequest failed".into());
        }

        WinHttpSendRequest(request.0, Some(&headers_w), None, 0, 0, 0)
            .map_err(|e| format!("Network request failed: {e}"))?;
        WinHttpReceiveResponse(request.0, std::ptr::null_mut())
            .map_err(|e| format!("No response from GitHub: {e}"))?;

        let mut status_code: u32 = 0;
        let mut status_len: u32 = std::mem::size_of::<u32>() as u32;
        let mut header_index: u32 = 0;
        WinHttpQueryHeaders(
            request.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            PCWSTR::null(),
            Some((&mut status_code as *mut u32).cast::<c_void>()),
            &mut status_len,
            &mut header_index,
        )
        .map_err(|e| format!("Failed reading HTTP status: {e}"))?;

        let mut body = Vec::new();
        loop {
            let mut avail: u32 = 0;
            WinHttpQueryDataAvailable(request.0, &mut avail)
                .map_err(|e| format!("WinHttpQueryDataAvailable failed: {e}"))?;
            if avail == 0 {
                break;
            }
            let remaining = MAX_RESPONSE_BYTES.saturating_sub(body.len());
            if remaining == 0 {
                break;
            }
            let to_read = (avail as usize).min(remaining).min(16 * 1024);
            let mut chunk = vec![0u8; to_read];
            let mut read_len: u32 = 0;
            WinHttpReadData(
                request.0,
                chunk.as_mut_ptr().cast::<c_void>(),
                to_read as u32,
                &mut read_len,
            )
            .map_err(|e| format!("WinHttpReadData failed: {e}"))?;
            if read_len == 0 {
                break;
            }
            body.extend_from_slice(&chunk[..read_len as usize]);
        }

        Ok((status_code, body))
    }
}

pub fn fetch_latest_github_release() -> UpdateCheckResult {
    let current = env!("CARGO_PKG_VERSION");
    let ua = format!("NadaEQ/{current} (Windows; x86_64)");
    let checked_at = unix_now_secs();

    match winhttp_https_get(GITHUB_API_HOST, GITHUB_RELEASES_API_PATH, &ua) {
        Ok((200, bytes)) => match parse_release_payload(current, &bytes) {
            Ok(res) => res,
            Err(err) => UpdateCheckResult {
                current_version: current.to_string(),
                latest_version: None,
                release_name: None,
                update_available: false,
                release_url: DEFAULT_RELEASES_URL.to_string(),
                download_url: None,
                asset_name: None,
                asset_size_bytes: None,
                release_notes: None,
                published_at: None,
                checked_at_unix: checked_at,
                error: Some(err),
            },
        },
        Ok((404, _)) => UpdateCheckResult {
            current_version: current.to_string(),
            latest_version: Some(current.to_string()),
            release_name: None,
            update_available: false,
            release_url: DEFAULT_RELEASES_URL.to_string(),
            download_url: None,
            asset_name: None,
            asset_size_bytes: None,
            release_notes: None,
            published_at: None,
            checked_at_unix: checked_at,
            error: None,
        },
        Ok((403 | 429, _)) => UpdateCheckResult {
            current_version: current.to_string(),
            latest_version: None,
            release_name: None,
            update_available: false,
            release_url: DEFAULT_RELEASES_URL.to_string(),
            download_url: None,
            asset_name: None,
            asset_size_bytes: None,
            release_notes: None,
            published_at: None,
            checked_at_unix: checked_at,
            error: Some("GitHub API rate limit reached — please try again later.".into()),
        },
        Ok((code, _)) => UpdateCheckResult {
            current_version: current.to_string(),
            latest_version: None,
            release_name: None,
            update_available: false,
            release_url: DEFAULT_RELEASES_URL.to_string(),
            download_url: None,
            asset_name: None,
            asset_size_bytes: None,
            release_notes: None,
            published_at: None,
            checked_at_unix: checked_at,
            error: Some(format!("GitHub returned HTTP {code}")),
        },
        Err(err) => UpdateCheckResult {
            current_version: current.to_string(),
            latest_version: None,
            release_name: None,
            update_available: false,
            release_url: DEFAULT_RELEASES_URL.to_string(),
            download_url: None,
            asset_name: None,
            asset_size_bytes: None,
            release_notes: None,
            published_at: None,
            checked_at_unix: checked_at,
            error: Some(err),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn semver_comparison_handles_v_prefix_prerelease_and_numeric_order() {
        assert!(is_newer_version("1.3.1", "v1.3.2"));
        assert!(is_newer_version("0.2.2", "v0.2.10"));
        assert!(!is_newer_version("1.3.2", "v1.3.2"));
        assert!(!is_newer_version("1.3.2", "v1.3.1"));
        assert!(!is_newer_version("1.3.2", "v1.4.0-rc.1"));
        assert!(!is_newer_version("1.3.2", "invalid-tag"));
        assert!(is_newer_version("1.3.2-rc.1", "v1.3.2"));
    }

    #[test]
    fn release_payload_picks_setup_exe_over_sha256() {
        let payload = br#"{
            "tag_name": "v1.4.0",
            "name": "NadaEQ v1.4.0",
            "html_url": "https://github.com/Kolya-YT/NadaEQ-RU/releases/tag/v1.4.0",
            "body": "Release notes",
            "published_at": "2026-12-20T00:00:00Z",
            "assets": [
                {"name": "NadaEQ_1.4.0_x64-setup.exe.sha256", "browser_download_url": "https://github.com/Kolya-YT/NadaEQ-RU/releases/download/v1.4.0/NadaEQ_1.4.0_x64-setup.exe.sha256", "size": 92},
                {"name": "NadaEQ_1.4.0_x64-setup.exe", "browser_download_url": "https://github.com/Kolya-YT/NadaEQ-RU/releases/download/v1.4.0/NadaEQ_1.4.0_x64-setup.exe", "size": 3400000}
            ]
        }"#;
        let res = parse_release_payload("1.3.2", payload).expect("parses payload");
        assert!(res.update_available);
        assert_eq!(res.latest_version.as_deref(), Some("1.4.0"));
        assert_eq!(res.asset_name.as_deref(), Some("NadaEQ_1.4.0_x64-setup.exe"));
        assert_eq!(res.asset_size_bytes, Some(3400000));
        assert_eq!(
            res.release_url,
            "https://github.com/Kolya-YT/NadaEQ-RU/releases/tag/v1.4.0"
        );
    }

    #[test]
    fn release_payload_rejects_external_release_url() {
        let payload = br#"{
            "tag_name": "v1.4.0",
            "html_url": "https://example.com/releases/tag/v1.4.0",
            "assets": []
        }"#;
        let res = parse_release_payload("1.3.2", payload).expect("parses payload");
        assert_eq!(res.release_url, DEFAULT_RELEASES_URL);
    }
}
