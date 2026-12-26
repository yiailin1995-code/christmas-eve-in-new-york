"""Cuts assets/shutter.wav out of a real camera recording.
Source: "Nice Camera click.wav" by mmaruska, CC0, https://freesound.org/s/167556/  (high quality preview mp3)
  afconvert -f WAVE -d LEI16@44100 -c 1 click.mp3 click.wav && python3 tools/shutter.py click.wav assets/shutter.wav"""
import array, sys, wave
START, END, FADE_IN, FADE_OUT = .200, .500, .002, .04  # seconds
w = wave.open(sys.argv[1]); R = w.getframerate(); a = array.array('h', w.readframes(w.getnframes()))[int(START * R):int(END * R)]
out = [v * min(1, i / (FADE_IN * R), (len(a) - i) / (FADE_OUT * R)) for i, v in enumerate(a)]
k = .8 * 32767 / max(map(abs, out))
o = wave.open(sys.argv[2], 'wb'); o.setparams((1, 2, R, 0, 'NONE', '')); o.writeframes(array.array('h', [round(v * k) for v in out]).tobytes()); o.close()
