import sys, struct, json
from pathlib import Path
import numpy as np
import sherpa_onnx

def report(**data):
    print(json.dumps(data), flush=True)

def run(source):
    folder = next(Path(__file__).parent.glob("models/sherpa-onnx-streaming-*"))
    def model(name):
        files = sorted(folder.glob(name+"*.onnx"), key=lambda p: p.stat().st_size)
        return str(files[0])
    recognizer = sherpa_onnx.OnlineRecognizer.from_transducer(
        tokens=str(folder/"tokens.txt"), encoder=model("encoder"),
        decoder=model("decoder"), joiner=model("joiner"), num_threads=3,
        enable_endpoint_detection=True, rule1_min_trailing_silence=2.4,
        rule2_min_trailing_silence=0.55, rule3_min_utterance_length=18)
    streams = [recognizer.create_stream() for _ in range(2)]
    last = ["",""]
    report(ready=True)
    while header := source.read(9):
        side, rate, size = struct.unpack("<BII", header)
        s = streams[side]
        s.accept_waveform(rate, np.frombuffer(source.read(size*4), dtype="<f4").copy())
        while recognizer.is_ready(s):
            recognizer.decode_stream(s)
        text = recognizer.get_result(s).strip()
        final = recognizer.is_endpoint(s)
        if text and (text != last[side] or final):
            report(side=side,text=text,final=final)
        last[side] = "" if final else text
        if final:
            recognizer.reset(s)

if __name__ == "__main__":
    run(sys.stdin.buffer)
