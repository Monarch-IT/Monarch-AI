use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use hound::{WavSpec, WavWriter};
use std::fs::File;
use std::io::BufWriter;
use std::sync::{Arc, Mutex};

pub struct AudioRecorder {
    samples: Arc<Mutex<Vec<f32>>>,
    is_recording: Arc<Mutex<bool>>,
    sample_rate: u32,
}

impl AudioRecorder {
    pub fn new() -> Self {
        Self {
            samples: Arc::new(Mutex::new(Vec::new())),
            is_recording: Arc::new(Mutex::new(false)),
            sample_rate: 16000, // 16kHz for Whisper
        }
    }

    pub fn start_recording(&mut self) -> Result<(), String> {
        let host = cpal::default_host();
        let device = host
            .default_input_device()
            .ok_or("No input device available")?;

        let config = device
            .default_input_config()
            .map_err(|e| e.to_string())?;

        self.sample_rate = config.sample_rate().0;
        
        let samples = Arc::clone(&self.samples);
        let is_recording = Arc::clone(&self.is_recording);

        // Clear previous samples
        samples.lock().unwrap().clear();
        *is_recording.lock().unwrap() = true;

        let err_fn = |err| eprintln!("Audio stream error: {}", err);

        let stream = match config.sample_format() {
            cpal::SampleFormat::F32 => device.build_input_stream(
                &config.into(),
                move |data: &[f32], _: &cpal::InputCallbackInfo| {
                    if *is_recording.lock().unwrap() {
                        samples.lock().unwrap().extend_from_slice(data);
                    }
                },
                err_fn,
                None,
            ),
            cpal::SampleFormat::I16 => device.build_input_stream(
                &config.into(),
                move |data: &[i16], _: &cpal::InputCallbackInfo| {
                    if *is_recording.lock().unwrap() {
                        let float_data: Vec<f32> = data.iter().map(|&s| s as f32 / 32768.0).collect();
                        samples.lock().unwrap().extend(float_data);
                    }
                },
                err_fn,
                None,
            ),
            _ => return Err("Unsupported sample format".to_string()),
        }
        .map_err(|e| e.to_string())?;

        stream.play().map_err(|e| e.to_string())?;

        // Keep stream alive (in real app, store it in struct)
        std::mem::forget(stream);

        Ok(())
    }

    pub fn stop_recording(&mut self, output_path: &str) -> Result<(), String> {
        *self.is_recording.lock().unwrap() = false;

        // Wait a bit for last samples
        std::thread::sleep(std::time::Duration::from_millis(100));

        let samples = self.samples.lock().unwrap();

        if samples.is_empty() {
            return Err("No audio data recorded".to_string());
        }

        // Write WAV file
        let spec = WavSpec {
            channels: 1,
            sample_rate: self.sample_rate,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        };

        let mut writer = WavWriter::create(output_path, spec)
            .map_err(|e| e.to_string())?;

        for &sample in samples.iter() {
            let amplitude = (sample * i16::MAX as f32) as i16;
            writer.write_sample(amplitude).map_err(|e| e.to_string())?;
        }

        writer.finalize().map_err(|e| e.to_string())?;

        Ok(())
    }
}
