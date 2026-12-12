import wave, struct, io, contextlib, json
from pathlib import Path
import numpy as np
import speech

def verify():
    folder = next(Path("models").glob("sherpa-*/test_wavs"))
    source = io.BytesIO()
    for side,name in enumerate(["0.wav","1.wav"]):
        with wave.open(str(folder/name)) as f:
            rate=f.getframerate()
            data=np.frombuffer(f.readframes(f.getnframes()),dtype="<i2").astype("f")/32768
        data=np.concatenate((data,np.zeros(rate*2,dtype="f")))
        for i in range(0,len(data),rate//50):
            chunk=data[i:i+rate//50]
            source.write(struct.pack("<BII",side,rate,len(chunk))+chunk.tobytes())
    source.seek(0)
    output=io.StringIO()
    with contextlib.redirect_stdout(output):
        speech.run(source)
    events=[json.loads(s) for s in output.getvalue().splitlines()]
    for side in [0,1]:
        results=[e for e in events if e.get("side")==side]
        assert any(not e["final"] for e in results)
        assert any(e["final"] for e in results)
        print(side, [e["text"] for e in results if e["final"]])
if __name__=="__main__":
    verify()
