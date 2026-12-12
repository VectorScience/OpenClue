use cpal::{
    traits::{DeviceTrait, HostTrait, StreamTrait},
    Stream,
};
use std::{io::Write, sync::mpsc::SyncSender};

pub fn open(
    side: u8,
    tx: SyncSender<Vec<u8>>,
    fail: impl Fn(String) + Send + 'static,
) -> Result<Stream, String> {
    let host = cpal::default_host();
    let dev = if side == 0 {
        host.default_output_device()
    } else {
        host.default_input_device()
    }
    .ok_or("未找到默认音频设备")?;
    let cfg = if side == 0 {
        dev.default_output_config()
    } else {
        dev.default_input_config()
    }
    .map_err(|e| e.to_string())?;
    let rate = cfg.sample_rate().0;
    let channels = cfg.channels() as usize;
    let stream = dev
        .build_input_stream(
            &cfg.into(),
            move |samples: &[f32], _| {
                let mut bytes = vec![side];
                bytes.extend(rate.to_le_bytes());
                bytes.extend(((samples.len() / channels) as u32).to_le_bytes());
                for frame in samples.chunks_exact(channels) {
                    bytes
                        .write_all(&(frame.iter().sum::<f32>() / channels as f32).to_le_bytes())
                        .unwrap();
                }
                let _ = tx.try_send(bytes);
            },
            move |e| fail(e.to_string()),
            None,
        )
        .map_err(|e| e.to_string())?;
    stream.play().map_err(|e| e.to_string())?;
    Ok(stream)
}
