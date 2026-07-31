from __future__ import annotations

import os
import shutil
import tempfile
import wave
from dataclasses import dataclass
from pathlib import Path

import azure.cognitiveservices.speech as speechsdk
import numpy as np


# ============================================================
# 基本配置
# ============================================================

OUTPUT_FILE = Path(
    r"D:\AI\LetterBingo\asset\audio\effects\bingo_mixed_adults.wav"
)

SAMPLE_RATE = 48_000
SAMPLE_WIDTH = 2  # 16-bit PCM
CHANNELS = 2

# 最终混音峰值，约为 -1 dBFS，避免削波。
TARGET_PEAK_DBFS = -1.0


@dataclass(frozen=True)
class VoiceTrack:
    """一条 Azure TTS 音轨的配置。"""

    name: str
    voice: str
    text: str
    delay_ms: int
    gain_db: float
    pan: float
    rate: str
    pitch: str
    style: str = "excited"
    style_degree: float = 1.20


# ============================================================
# 庆祝音效设计
#
# 效果：
# 1. 两女两男略微错开喊 “Bingo!”
# 2. 女声主说 “Great job!”
# 3. 男声稍后补一句短促的 “Yeah!”
#
# pan:
#   -1.0 = 最左
#    0.0 = 中央
#    1.0 = 最右
# ============================================================

TRACKS = [
    VoiceTrack(
        name="female_jenny_bingo",
        voice="en-US-JennyNeural",
        text="Bingo!",
        delay_ms=0,
        gain_db=-2.0,
        pan=-0.22,
        rate="+8%",
        pitch="+2%",
        style_degree=1.25,
    ),
    VoiceTrack(
        name="male_guy_bingo",
        voice="en-US-GuyNeural",
        text="Bingo!",
        delay_ms=22,
        gain_db=-2.2,
        pan=0.22,
        rate="+7%",
        pitch="-2%",
        style_degree=1.25,
    ),
    VoiceTrack(
        name="female_aria_bingo",
        voice="en-US-AriaNeural",
        text="Bingo!",
        delay_ms=42,
        gain_db=-4.0,
        pan=-0.42,
        rate="+10%",
        pitch="+4%",
        style_degree=1.20,
    ),
    VoiceTrack(
        name="male_davis_bingo",
        voice="en-US-DavisNeural",
        text="Bingo!",
        delay_ms=62,
        gain_db=-4.0,
        pan=0.42,
        rate="+8%",
        pitch="-4%",
        style_degree=1.20,
    ),
    VoiceTrack(
        name="female_jenny_great_job",
        voice="en-US-JennyNeural",
        text="Great job!",
        delay_ms=880,
        gain_db=-1.5,
        pan=-0.10,
        rate="+6%",
        pitch="+1%",
        style_degree=1.20,
    ),
    VoiceTrack(
        name="male_guy_yeah",
        voice="en-US-GuyNeural",
        text="Yeah!",
        # 实际开始时间由 RELATIVE_STARTS 动态计算。
        delay_ms=0,
        gain_db=-4.5,
        pan=0.25,
        rate="+10%",
        pitch="+1%",
        style_degree=1.20,
    ),
]

# 动态接力规则：
# male_guy_yeah 会在 female_jenny_great_job 完全结束后，
# 再等待 180ms 才开始，确保两句话没有重叠。
RELATIVE_STARTS: dict[str, tuple[str, int]] = {
    "male_guy_yeah": ("female_jenny_great_job", 180),
}


def xml_escape(text: str) -> str:
    """对 SSML 文本进行最基本的 XML 转义。"""
    return (
        text.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&apos;")
    )


def build_ssml(track: VoiceTrack) -> str:
    """根据音轨配置生成 Azure Speech SSML。"""

    safe_text = xml_escape(track.text)

    return f"""
<speak
    version="1.0"
    xmlns="http://www.w3.org/2001/10/synthesis"
    xmlns:mstts="https://www.w3.org/2001/mstts"
    xml:lang="en-US">
    <voice name="{track.voice}">
        <mstts:express-as
            style="{track.style}"
            styledegree="{track.style_degree}">
            <prosody
                rate="{track.rate}"
                pitch="{track.pitch}"
                volume="+0%">
                {safe_text}
            </prosody>
        </mstts:express-as>
    </voice>
</speak>
""".strip()


def synthesize_track(
    speech_key: str,
    speech_region: str,
    track: VoiceTrack,
    output_path: Path,
) -> None:
    """调用 Azure AI Speech 生成一条 48kHz 单声道 WAV 音轨。"""

    speech_config = speechsdk.SpeechConfig(
        subscription=speech_key,
        region=speech_region,
    )

    speech_config.set_speech_synthesis_output_format(
        speechsdk.SpeechSynthesisOutputFormat.Riff48Khz16BitMonoPcm
    )

    synthesizer = speechsdk.SpeechSynthesizer(
        speech_config=speech_config,
        audio_config=None,
    )

    ssml = build_ssml(track)
    result = synthesizer.speak_ssml_async(ssml).get()

    if result.reason == speechsdk.ResultReason.SynthesizingAudioCompleted:
        audio_stream = speechsdk.AudioDataStream(result)
        audio_stream.save_to_wav_file(str(output_path))
        print(f"[OK] 已生成：{track.name}")
        return

    if result.reason == speechsdk.ResultReason.Canceled:
        cancellation = speechsdk.SpeechSynthesisCancellationDetails(result)

        raise RuntimeError(
            "\n".join(
                [
                    "Azure Speech 合成失败。",
                    f"音轨名称：{track.name}",
                    f"Azure 音色：{track.voice}",
                    f"取消原因：{cancellation.reason}",
                    f"错误详情：{cancellation.error_details}",
                ]
            )
        )

    raise RuntimeError(
        f"Azure Speech 返回未知状态：{result.reason}，voice={track.voice}"
    )


def read_mono_wav(path: Path) -> tuple[np.ndarray, int]:
    """读取单声道 16-bit PCM WAV，返回 float32 样本和采样率。"""

    with wave.open(str(path), "rb") as wav_file:
        channels = wav_file.getnchannels()
        sample_width = wav_file.getsampwidth()
        sample_rate = wav_file.getframerate()
        frame_count = wav_file.getnframes()
        raw_data = wav_file.readframes(frame_count)

    if channels != 1:
        raise ValueError(
            f"{path} 不是单声道 WAV：channels={channels}"
        )

    if sample_width != SAMPLE_WIDTH:
        raise ValueError(
            f"{path} 不是 16-bit WAV：sample_width={sample_width}"
        )

    samples = np.frombuffer(raw_data, dtype=np.int16).astype(np.float32)
    return samples, sample_rate


def trim_silence(
    samples: np.ndarray,
    sample_rate: int,
    threshold: float = 90.0,
    padding_before_ms: int = 18,
    padding_after_ms: int = 35,
) -> np.ndarray:
    """
    裁剪 Azure TTS 音频前后的静音。

    padding 用于避免裁掉辅音起始或单词尾音。
    """

    active_indexes = np.flatnonzero(np.abs(samples) > threshold)

    if active_indexes.size == 0:
        return samples

    padding_before = int(sample_rate * padding_before_ms / 1000)
    padding_after = int(sample_rate * padding_after_ms / 1000)

    start = max(0, int(active_indexes[0]) - padding_before)
    end = min(
        len(samples),
        int(active_indexes[-1]) + padding_after + 1,
    )

    return samples[start:end]


def apply_fade(
    samples: np.ndarray,
    sample_rate: int,
    fade_in_ms: int = 5,
    fade_out_ms: int = 20,
) -> np.ndarray:
    """添加轻微淡入淡出，减少拼接时的爆音。"""

    result = samples.copy()

    fade_in_frames = min(
        len(result),
        int(sample_rate * fade_in_ms / 1000),
    )
    fade_out_frames = min(
        len(result),
        int(sample_rate * fade_out_ms / 1000),
    )

    if fade_in_frames > 1:
        result[:fade_in_frames] *= np.linspace(
            0.0,
            1.0,
            fade_in_frames,
            dtype=np.float32,
        )

    if fade_out_frames > 1:
        result[-fade_out_frames:] *= np.linspace(
            1.0,
            0.0,
            fade_out_frames,
            dtype=np.float32,
        )

    return result


def db_to_linear(db: float) -> float:
    """将 dB 转换为线性增益。"""
    return float(10 ** (db / 20.0))


def mono_to_stereo(samples: np.ndarray, pan: float) -> np.ndarray:
    """
    将单声道样本转换为立体声，并使用等功率声像。

    pan:
      -1.0 = 左
       0.0 = 中央
       1.0 = 右
    """

    normalized_pan = float(np.clip(pan, -1.0, 1.0))
    angle = (normalized_pan + 1.0) * np.pi / 4.0

    left_gain = float(np.cos(angle))
    right_gain = float(np.sin(angle))

    return np.column_stack(
        (
            samples * left_gain,
            samples * right_gain,
        )
    )


def mix_tracks(
    source_files: dict[str, Path],
    output_path: Path,
) -> None:
    """将所有 TTS 音轨混合成一份立体声庆祝音效。"""

    prepared_tracks: dict[str, tuple[VoiceTrack, np.ndarray]] = {}
    detected_sample_rate: int | None = None

    for track in TRACKS:
        source_path = source_files[track.name]
        samples, sample_rate = read_mono_wav(source_path)

        if detected_sample_rate is None:
            detected_sample_rate = sample_rate
        elif sample_rate != detected_sample_rate:
            raise ValueError(
                "音轨采样率不一致："
                f"{sample_rate} != {detected_sample_rate}"
            )

        samples = trim_silence(
            samples=samples,
            sample_rate=sample_rate,
        )

        samples = apply_fade(
            samples=samples,
            sample_rate=sample_rate,
        )

        samples *= db_to_linear(track.gain_db)

        stereo_samples = mono_to_stereo(
            samples=samples,
            pan=track.pan,
        )

        prepared_tracks[track.name] = (track, stereo_samples)

    if detected_sample_rate is None:
        raise RuntimeError("没有可混合的音频。")

    # 先使用固定 delay_ms 计算基础起点。
    offsets: dict[str, int] = {
        track.name: int(detected_sample_rate * track.delay_ms / 1000)
        for track in TRACKS
    }

    # 再覆盖需要“等上一句完全结束后再开始”的相对起点。
    for target_name, (source_name, gap_ms) in RELATIVE_STARTS.items():
        if target_name not in prepared_tracks:
            raise KeyError(f"找不到目标音轨：{target_name}")
        if source_name not in prepared_tracks:
            raise KeyError(f"找不到前置音轨：{source_name}")

        _, source_samples = prepared_tracks[source_name]
        source_end = offsets[source_name] + len(source_samples)
        gap_frames = int(detected_sample_rate * gap_ms / 1000)

        offsets[target_name] = source_end + gap_frames

    max_frames = max(
        offsets[name] + len(stereo_samples)
        for name, (_, stereo_samples) in prepared_tracks.items()
    )

    # 末尾保留 150ms，避免尾音被截断。
    max_frames += int(detected_sample_rate * 0.15)

    mixed = np.zeros(
        (max_frames, CHANNELS),
        dtype=np.float32,
    )

    for name, (track, stereo_samples) in prepared_tracks.items():
        offset = offsets[name]
        end = offset + len(stereo_samples)

        mixed[offset:end] += stereo_samples

        print(
            f"[MIX] {name}: "
            f"start={offset / detected_sample_rate:.3f}s, "
            f"duration={len(stereo_samples) / detected_sample_rate:.3f}s"
        )

    peak = float(np.max(np.abs(mixed)))

    if peak <= 0:
        raise RuntimeError("混音结果为空。")

    target_peak = 32767.0 * db_to_linear(TARGET_PEAK_DBFS)
    mixed *= target_peak / peak

    pcm = np.clip(
        np.round(mixed),
        -32768,
        32767,
    ).astype(np.int16)

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    with wave.open(str(output_path), "wb") as wav_file:
        wav_file.setnchannels(CHANNELS)
        wav_file.setsampwidth(SAMPLE_WIDTH)
        wav_file.setframerate(detected_sample_rate)
        wav_file.writeframes(pcm.tobytes())

    duration_seconds = len(pcm) / detected_sample_rate

    print()
    print("========================================")
    print("Bingo 庆祝音效生成完成")
    print("========================================")
    print(f"输出文件：{output_path}")
    print(f"采样率：{detected_sample_rate} Hz")
    print("位深：16-bit PCM")
    print("声道：Stereo")
    print(f"时长：{duration_seconds:.2f} 秒")
    print(f"峰值目标：{TARGET_PEAK_DBFS:.1f} dBFS")


def validate_environment() -> tuple[str, str]:
    """检查 Azure Speech 环境变量。"""

    speech_key = os.getenv("SPEECH_KEY")
    speech_region = os.getenv("SPEECH_REGION")

    missing_variables: list[str] = []

    if not speech_key:
        missing_variables.append("SPEECH_KEY")

    if not speech_region:
        missing_variables.append("SPEECH_REGION")

    if missing_variables:
        joined = ", ".join(missing_variables)

        raise RuntimeError(
            "\n".join(
                [
                    f"缺少环境变量：{joined}",
                    "",
                    "PowerShell 设置示例：",
                    '$env:SPEECH_KEY="你的 Azure Speech Key"',
                    '$env:SPEECH_REGION="japaneast"',
                ]
            )
        )

    return speech_key, speech_region


def main() -> int:
    speech_key, speech_region = validate_environment()

    temp_directory = Path(
        tempfile.mkdtemp(prefix="letter_bingo_tts_")
    )

    print("Azure AI Speech Bingo 庆祝音效生成器")
    print(f"临时目录：{temp_directory}")
    print()

    try:
        generated_files: dict[str, Path] = {}

        for index, track in enumerate(TRACKS, start=1):
            destination = temp_directory / f"{track.name}.wav"

            print(
                f"[{index}/{len(TRACKS)}] "
                f"生成 {track.name}：{track.text}"
            )

            synthesize_track(
                speech_key=speech_key,
                speech_region=speech_region,
                track=track,
                output_path=destination,
            )

            generated_files[track.name] = destination

        print()
        print("正在混合音轨……")

        mix_tracks(
            source_files=generated_files,
            output_path=OUTPUT_FILE,
        )

        return 0

    finally:
        shutil.rmtree(
            temp_directory,
            ignore_errors=True,
        )


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        print()
        print("[CANCELLED] 用户取消了生成。")
        raise SystemExit(130)
    except Exception as exc:
        print()
        print("========================================")
        print("[ERROR] 生成失败")
        print("========================================")
        print(exc)
        raise SystemExit(1)
