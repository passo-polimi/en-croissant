use std::{
    fs::create_dir_all,
    io::{BufReader, BufWriter, Write},
    path::{Path, PathBuf},
    time::{Duration, Instant},
};

use log::info;
use reqwest::{header::HeaderMap, Client};
use specta::Type;

#[cfg(unix)]
use std::os::unix::fs::PermissionsExt;

use flate2::read::GzDecoder;
use futures_util::StreamExt;

use crate::error::Error;
use crate::progress::update_progress;
use crate::AppState;

#[tauri::command]
#[specta::specta]
pub async fn download_file(
    id: String,
    url: String,
    path: PathBuf,
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    token: Option<String>,
    finalize: Option<bool>,
    total_size: Option<u32>,
) -> Result<(), Error> {
    let finalize = finalize.unwrap_or(true);
    info!("Downloading file from {}", url);
    let client = Client::builder()
        .connect_timeout(Duration::from_secs(30))
        .read_timeout(Duration::from_secs(60))
        .build()?;

    let mut req = client.get(&url);
    // add Bearer if token is present
    if let Some(token) = token {
        let mut header_map = HeaderMap::new();
        header_map.insert("Authorization", format!("Bearer {token}").parse().unwrap());
        req = req.headers(header_map);
    }
    let res = match req.send().await.and_then(|r| r.error_for_status()) {
        Ok(r) => r,
        Err(e) => {
            state.progress_state.remove(&id);
            return Err(e.into());
        }
    };
    let total_size = if let Some(total_size) = total_size {
        Some(total_size as u64)
    } else {
        res.content_length()
    };

    let kind = archive_kind(&url);
    let tmp_path = if kind.is_some() {
        path.with_extension("download.tmp")
    } else {
        let mut p = path.as_os_str().to_os_string();
        p.push(".download.tmp");
        PathBuf::from(p)
    };
    if let Some(parent) = tmp_path.parent() {
        create_dir_all(parent)?;
    }

    let download_res: Result<(), Error> = async {
        let tmp_file = std::fs::File::create(&tmp_path)?;
        let mut writer = BufWriter::new(tmp_file);
        let mut downloaded: u64 = 0;
        let mut last_progress: f32 = -1.0;
        let mut last_emit = Instant::now()
            .checked_sub(Duration::from_secs(1))
            .unwrap_or_else(Instant::now);
        let mut stream = res.bytes_stream();

        while let Some(item) = stream.next().await {
            let chunk = item?;
            writer.write_all(&chunk)?;
            downloaded += chunk.len() as u64;
            if let Some(total_size) = total_size {
                if total_size > 0 {
                    let progress = ((downloaded as f32 / total_size as f32) * 100.0).min(100.0);
                    if (progress - last_progress) >= 0.5
                        || last_emit.elapsed() >= Duration::from_millis(150)
                        || downloaded >= total_size
                    {
                        update_progress(&state.progress_state, &app, id.clone(), progress, false)?;
                        last_progress = progress;
                        last_emit = Instant::now();
                    }
                }
            }
        }
        writer.flush()?;
        Ok(())
    }
    .await;

    if let Err(e) = download_res {
        if tmp_path.exists() {
            let _ = std::fs::remove_file(&tmp_path);
        }
        state.progress_state.remove(&id);
        return Err(e);
    }

    info!("Downloaded file to {}", path.display());

    let unpack_res: Result<(), Error> = match kind {
        Some(ArchiveKind::Zip) => unzip_file_from_path(&path, &tmp_path).await,
        Some(ArchiveKind::Tar) => {
            let f = std::fs::File::open(&tmp_path)?;
            let mut archive = tar::Archive::new(BufReader::new(f));
            archive.unpack(&path)?;
            Ok(())
        }
        Some(ArchiveKind::TarGz) => unpack_tar_gz_from_path(&path, &tmp_path),
        None => {
            if let Some(parent) = path.parent() {
                create_dir_all(parent)?;
            }
            if std::fs::rename(&tmp_path, &path).is_err() {
                std::fs::copy(&tmp_path, &path)?;
                let _ = std::fs::remove_file(&tmp_path);
            }
            Ok(())
        }
    };
    if tmp_path.exists() {
        let _ = std::fs::remove_file(&tmp_path);
    }
    unpack_res?;

    if finalize {
        update_progress(&state.progress_state, &app, id, 100.0, true)?;
    }
    // remove_file(&path).await;
    Ok(())
}

fn unpack_tar_gz_from_path(path: &Path, archive_path: &Path) -> Result<(), Error> {
    let f = std::fs::File::open(archive_path)?;
    let decoder = GzDecoder::new(BufReader::new(f));
    let mut archive = tar::Archive::new(decoder);
    archive.unpack(path)?;
    Ok(())
}

#[derive(Debug, PartialEq)]
enum ArchiveKind {
    Zip,
    Tar,
    TarGz,
}

fn archive_kind(url: &str) -> Option<ArchiveKind> {
    let path = url.split(['?', '#']).next().unwrap_or(url);

    if path.ends_with(".tar.gz") {
        Some(ArchiveKind::TarGz)
    } else if path.ends_with(".zip") {
        Some(ArchiveKind::Zip)
    } else if path.ends_with(".tar") {
        Some(ArchiveKind::Tar)
    } else {
        None
    }
}

pub async fn unzip_file_from_path(path: &Path, archive_path: &Path) -> Result<(), Error> {
    let f = std::fs::File::open(archive_path)?;
    let mut archive = zip::ZipArchive::new(BufReader::new(f))?;
    for i in 0..archive.len() {
        let mut file = archive.by_index(i)?;
        let outpath = path.join(file.mangled_name()?);
        if file.name()?.ends_with('/') {
            info!(
                "File {} extracted to \"{}\"",
                i,
                outpath.as_path().display()
            );
            create_dir_all(&outpath)?;
        } else {
            info!(
                "File {} extracted to \"{}\" ({} bytes)",
                i,
                outpath.as_path().display(),
                file.size()
            );
            if let Some(p) = outpath.parent() {
                if !p.exists() {
                    create_dir_all(p)?;
                }
            }
            let mut outfile = std::fs::File::create(&outpath)?;
            std::io::copy(&mut file, &mut outfile)?;
        }
    }
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub async fn set_file_as_executable(_path: String) -> Result<(), Error> {
    #[cfg(unix)]
    {
        let path = Path::new(&_path);
        let metadata = std::fs::metadata(path)?;
        let mut permissions = metadata.permissions();
        permissions.set_mode(0o755);
        std::fs::set_permissions(path, permissions)?;
    }
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub async fn file_exists(path: String, app: tauri::AppHandle) -> Result<bool, Error> {
    let p = Path::new(&path);
    if is_content_uri(p) {
        return Ok(open_readable_file(&app, p).is_ok());
    }
    Ok(p.exists())
}

#[derive(Debug, Type, serde::Serialize)]
pub struct FileMetadata {
    pub last_modified: u32,
}

#[tauri::command]
#[specta::specta]
pub async fn get_file_metadata(path: String, app: tauri::AppHandle) -> Result<FileMetadata, Error> {
    let p = Path::new(&path);
    if is_content_uri(p) {
        let secs = open_readable_file(&app, p)
            .ok()
            .and_then(|f| f.metadata().ok())
            .and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(std::time::SystemTime::UNIX_EPOCH).ok())
            .map(|d| d.as_secs() as u32)
            .unwrap_or(0);
        return Ok(FileMetadata {
            last_modified: secs,
        });
    }
    let metadata = std::fs::metadata(p)?;
    let last_modified = metadata
        .modified()?
        .duration_since(std::time::SystemTime::UNIX_EPOCH)?;
    Ok(FileMetadata {
        last_modified: last_modified.as_secs() as u32,
    })
}

pub fn is_content_uri(path: &Path) -> bool {
    path.to_str().is_some_and(|s| s.starts_with("content://"))
}

pub fn open_readable_file(app: &tauri::AppHandle, path: &Path) -> Result<std::fs::File, Error> {
    #[cfg(target_os = "android")]
    if is_content_uri(path) {
        use tauri_plugin_android_fs::{AndroidFsExt, FsUri};
        let uri = FsUri::from_uri(path.to_string_lossy().as_ref());
        return app
            .android_fs()
            .open_file_readable(&uri)
            .map_err(|e| std::io::Error::other(e.to_string()).into());
    }
    #[cfg(not(target_os = "android"))]
    let _ = app;
    Ok(std::fs::File::open(path)?)
}

pub fn open_writable_file(
    app: &tauri::AppHandle,
    path: &Path,
    truncate: bool,
) -> Result<std::fs::File, Error> {
    #[cfg(target_os = "android")]
    if is_content_uri(path) {
        use tauri_plugin_android_fs::{AndroidFsExt, FileAccessMode, FsUri};
        let uri = FsUri::from_uri(path.to_string_lossy().as_ref());
        if truncate {
            return app
                .android_fs()
                .open_file_writable(&uri)
                .map_err(|e| std::io::Error::other(e.to_string()).into());
        }
        return app
            .android_fs()
            .open_file_with_fallback(&uri, [FileAccessMode::Write, FileAccessMode::ReadWrite])
            .map(|(f, _)| f)
            .map_err(|e| std::io::Error::other(e.to_string()).into());
    }
    #[cfg(not(target_os = "android"))]
    let _ = app;
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            create_dir_all(parent)?;
        }
    }
    let mut opts = std::fs::OpenOptions::new();
    opts.create(true).write(true);
    if truncate {
        opts.truncate(true);
    }
    Ok(opts.open(path)?)
}

#[tauri::command]
#[specta::specta]
pub async fn write_bytes_to_path(
    path: PathBuf,
    data: Vec<u8>,
    app: tauri::AppHandle,
) -> Result<(), Error> {
    let mut file = open_writable_file(&app, &path, true)?;
    file.write_all(&data)?;
    file.flush()?;
    Ok(())
}

#[tauri::command]
#[specta::specta]
pub async fn write_text_to_path(
    path: PathBuf,
    content: String,
    append: Option<bool>,
    app: tauri::AppHandle,
) -> Result<(), Error> {
    use std::io::{Read, Seek, SeekFrom};
    if append.unwrap_or(false) {
        if is_content_uri(&path) {
            let mut existing = Vec::new();
            if let Ok(mut r) = open_readable_file(&app, &path) {
                let _ = r.read_to_end(&mut existing);
            }
            existing.extend_from_slice(content.as_bytes());
            let mut w = open_writable_file(&app, &path, true)?;
            w.write_all(&existing)?;
            w.flush()?;
            return Ok(());
        }
        if let Some(parent) = path.parent() {
            if !parent.as_os_str().is_empty() && !parent.exists() {
                create_dir_all(parent)?;
            }
        }
        let mut opts = std::fs::OpenOptions::new();
        opts.create(true).append(true);
        let mut file = opts.open(&path)?;
        file.seek(SeekFrom::End(0))?;
        file.write_all(content.as_bytes())?;
        file.flush()?;
        return Ok(());
    }
    let mut file = open_writable_file(&app, &path, true)?;
    file.write_all(content.as_bytes())?;
    file.flush()?;
    Ok(())
}
