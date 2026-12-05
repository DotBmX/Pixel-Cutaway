/* Driver: fixed-step-free real-time clock, nearest-neighbour upscale, and an
   in-page recorder so the short can be exported as a video file. */
(function () {
  'use strict';

  var W = 270, H = 480, SCALE = 4;

  var off = document.createElement('canvas');
  off.width = W; off.height = H;
  var ctx = off.getContext('2d', { willReadFrequently: true });

  var out = document.getElementById('stage');
  var view = out.getContext('2d');
  out.width = W * SCALE;
  out.height = H * SCALE;

  var seek = document.getElementById('seek');
  var playBtn = document.getElementById('play');
  var restartBtn = document.getElementById('restart');
  var recBtn = document.getElementById('rec');
  var dl = document.getElementById('dl');
  var hint = document.getElementById('hint');

  var DUR = window.WORLD.dur;
  var tNow = 0, playing = true, last = performance.now();
  var recorder = null, chunks = [], stream = null, recording = false;

  seek.max = String(DUR);

  function render(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    window.SCENE.draw(ctx, t);
    ctx.globalAlpha = 1;
    window.HUD.draw(ctx, t);
    view.imageSmoothingEnabled = false;
    view.drawImage(off, 0, 0, out.width, out.height);
  }

  function setHint(s) { hint.textContent = s; }

  function loop(now) {
    var dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    if (playing) {
      tNow += dt;
      if (tNow >= DUR) {
        tNow = DUR;
        playing = false;
        playBtn.textContent = 'Play';
        end();
      }
      seek.value = String(tNow);
    }
    render(tNow);
    requestAnimationFrame(loop);
  }

  function end() {
    if (recording && recorder && recorder.state !== 'inactive') recorder.stop();
  }

  playBtn.addEventListener('click', function () {
    if (tNow >= DUR) tNow = 0;
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
  });

  restartBtn.addEventListener('click', function () {
    tNow = 0;
    playing = true;
    playBtn.textContent = 'Pause';
  });

  seek.addEventListener('input', function () {
    tNow = parseFloat(seek.value);
    playing = false;
    playBtn.textContent = 'Play';
  });

  function pickMime() {
    if (!window.MediaRecorder) return '';
    var list = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return '';
  }

  recBtn.addEventListener('click', function () {
    if (recording) return;
    if (!out.captureStream) {
      setHint('This browser cannot record. Use the iPhone screen recorder instead.');
      return;
    }
    var mime = pickMime();
    if (!mime) {
      setHint('This browser cannot record. Use the iPhone screen recorder instead.');
      return;
    }

    try {
      stream = out.captureStream(30);
    } catch (e) {
      setHint('Screen capture was refused. Use the iPhone screen recorder instead.');
      return;
    }

    chunks = [];
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12000000 });
    recorder.ondataavailable = function (e) {
      if (e.data && e.data.size) chunks.push(e.data);
    };
    recorder.onstop = function () {
      recording = false;
      recBtn.textContent = 'Record';
      if (stream) {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        stream = null;
      }
      var type = mime.split(';')[0];
      var blob = new Blob(chunks, { type: type });
      var ext = type === 'video/mp4' ? 'mp4' : 'webm';
      dl.href = URL.createObjectURL(blob);
      dl.download = 'how-does-a-washing-machine-work.' + ext;
      dl.textContent = 'Save .' + ext;
      dl.hidden = false;
      setHint('Recorded 0:32 — tap Save .' + ext + ' to keep the file.');
    };

    tNow = 0;
    playing = true;
    recording = true;
    playBtn.textContent = 'Pause';
    seek.value = '0';
    dl.hidden = true;
    recBtn.textContent = 'Recording…';
    setHint('Recording 0:32 in real time — leave this page open.');
    recorder.start(250);
  });

  window.renderAt = render;
  window.grab = function () { return off.toDataURL('image/png'); };
  render(0);
  requestAnimationFrame(loop);
})();
