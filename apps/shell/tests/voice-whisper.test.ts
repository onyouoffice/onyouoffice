// Ported in part from OpenWhispr's tests (test/helpers/whisperServerVadArgs.test.js,
// whisperServerInferenceFields.test.js, whisperVadConfig.test.js, downloadIntegrity.test.js;
// MIT, Copyright (c) 2024 OpenWhispr Team, see tools/notices/openwhispr.txt).
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it } from 'vitest'
import {
  downloadFile,
  verifyFileSha256,
  type DownloadTransport,
} from '../src/main/voice/download-utils'
import { isTrusted, urlIsTrusted } from '../src/main/voice/registry-download-trust'
import { isPcm16Mono16kWav, parseWavFormat } from '../src/main/voice/wav-format'
import { WhisperManager } from '../src/main/voice/whisper-manager'
import {
  DEFAULT_WHISPER_MODEL,
  WHISPER_MODELS,
  isWhisperModelId,
  type WhisperModelInfo,
} from '../src/main/voice/whisper-models'
import {
  INFERENCE_DECODER_FIELDS,
  WhisperServerManager,
  buildWhisperServerArgs,
  computeTranscriptionTimeoutMs,
  isHealthyResponse,
  isRecordedServer,
  modelLaunch,
  newRequestPath,
  reapStaleWhisperServer,
  resolveWhisperThreads,
  whisperServerBinaryName,
} from '../src/main/voice/whisper-server'
import { sanitizeWhisperVadConfig } from '../src/main/voice/whisper-vad-config'
import release from '../src/main/voice/whisper-cpp-release.json'

const digest = (text: string) => createHash('sha256').update(text).digest('hex')

const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})
function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'voice-test-'))
  dirs.push(d)
  return d
}

/** Serves `body`; a Range request gets 206 with the bytes after `rangeStart`. */
function fakeTransport(body: Buffer, rangeStart = 0): DownloadTransport {
  return (_url, headers) => {
    const stream = new PassThrough()
    const ranged = !!headers['Range']
    const payload = ranged ? body.subarray(0) : body
    queueMicrotask(() => stream.end(payload))
    return {
      response: Promise.resolve({
        statusCode: ranged ? 206 : 200,
        headers: ranged
          ? { 'content-range': `bytes ${rangeStart}-/${rangeStart + payload.length}` }
          : { 'content-length': String(payload.length) },
        body: stream,
      }),
      abort: () => stream.destroy(),
    }
  }
}

function wav(sampleRate: number, channels: number, bits = 16): Uint8Array {
  const b = Buffer.alloc(44)
  b.write('RIFF', 0, 'ascii')
  b.writeUInt32LE(36, 4)
  b.write('WAVE', 8, 'ascii')
  b.write('fmt ', 12, 'ascii')
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(channels, 22)
  b.writeUInt32LE(sampleRate, 24)
  b.writeUInt32LE((sampleRate * channels * bits) / 8, 28)
  b.writeUInt16LE((channels * bits) / 8, 32)
  b.writeUInt16LE(bits, 34)
  b.write('data', 36, 'ascii')
  b.writeUInt32LE(0, 40)
  return new Uint8Array(b)
}

describe('speech model registry', () => {
  it('pins a trusted HTTPS download and a SHA-256 for every model', () => {
    for (const [id, model] of Object.entries(WHISPER_MODELS)) {
      expect(isTrusted(model), id).toBe(true)
      expect(model.fileName, id).toMatch(/^ggml-[\w.-]+\.bin$/)
      expect(model.downloadUrl.endsWith(`/${model.fileName}`), id).toBe(true)
    }
    expect(isWhisperModelId(DEFAULT_WHISPER_MODEL)).toBe(true)
    expect(WHISPER_MODELS[DEFAULT_WHISPER_MODEL].recommended).toBe(true)
  })

  it('refuses other hosts, publishers, plain http and missing hashes', () => {
    expect(urlIsTrusted('https://huggingface.co/someone/whisper/resolve/main/x.bin')).toBe(false)
    expect(urlIsTrusted('http://huggingface.co/ggerganov/whisper.cpp/resolve/main/x.bin')).toBe(
      false,
    )
    expect(urlIsTrusted('https://example.com/ggerganov/x.bin')).toBe(false)
    expect(
      isTrusted({ downloadUrl: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/x.bin' }),
    ).toBe(false)
  })

  it('lists ten models in a primary and a lightweight group with complete metadata', () => {
    const ids = Object.keys(WHISPER_MODELS)
    expect(ids).toHaveLength(10)
    expect(
      ids.filter((id) => WHISPER_MODELS[id as keyof typeof WHISPER_MODELS].group === 'primary'),
    ).toEqual(['turbo-q5', 'turbo-q8', 'turbo', 'large-q5', 'large-v3'])
    expect(
      ids.filter((id) => WHISPER_MODELS[id as keyof typeof WHISPER_MODELS].group === 'lightweight'),
    ).toEqual(['medium-q5', 'small', 'small-q5', 'base', 'tiny'])
    const fileNames = new Set<string>()
    for (const [id, model] of Object.entries(WHISPER_MODELS)) {
      const info: WhisperModelInfo = model
      expect(info.name, id).toMatch(/^Whisper /)
      expect(info.hfPageUrl, id).toBe(
        `https://huggingface.co/ggerganov/whisper.cpp/blob/main/${info.fileName}`,
      )
      expect(['Q5_0', 'Q5_1', 'Q8_0', 'FP16'], id).toContain(info.quantization)
      expect(info.params, id).toMatch(/^\d+(?:\.\d+)?[MB]$/)
      expect(info.minRamGb, id).toBeGreaterThan(0)
      expect(info.summaryEn.length, id).toBeGreaterThan(0)
      expect(info.summaryKo, id).toMatch(/[\uac00-\ud7a3]/)
      expect(info.sha256, id).toMatch(/^[a-f0-9]{64}$/)
      expect(Number.isSafeInteger(info.expectedSizeBytes), id).toBe(true)
      expect(info.sizeMb, id).toBe(Math.round(info.expectedSizeBytes / 1e6))
      expect(
        ['modelTiny', 'modelBase', 'modelSmall', 'modelTurboQ5', 'modelLargeQ5', 'modelTurbo'],
        id,
      ).toContain(info.descriptionKey)
      expect(fileNames.has(info.fileName), id).toBe(false)
      fileNames.add(info.fileName)
    }
    expect(Object.values(WHISPER_MODELS).filter((m) => 'recommended' in m)).toHaveLength(1)
  })

  it('pins the Hugging Face LFS size and hash of the new models', () => {
    expect(WHISPER_MODELS['turbo-q8']).toMatchObject({
      fileName: 'ggml-large-v3-turbo-q8_0.bin',
      expectedSizeBytes: 874188075,
      sha256: '317eb69c11673c9de1e1f0d459b253999804ec71ac4c23c17ecf5fbe24e259a1',
    })
    expect(WHISPER_MODELS['large-v3']).toMatchObject({
      fileName: 'ggml-large-v3.bin',
      expectedSizeBytes: 3095033483,
      sha256: '64d182b440b98d5203c4f9bd541544d84c605196c4f7b845dfa11fb23594d1e2',
    })
    expect(WHISPER_MODELS['medium-q5']).toMatchObject({
      fileName: 'ggml-medium-q5_0.bin',
      expectedSizeBytes: 539212467,
      sha256: '19fea4b380c3a618ec4723c3eef2eb785ffba0d0538cf43f8f235e7b3b34220f',
    })
    expect(WHISPER_MODELS['small-q5']).toMatchObject({
      fileName: 'ggml-small-q5_1.bin',
      expectedSizeBytes: 190085487,
      sha256: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb',
    })
  })

  it('accepts only registry ids as model names', () => {
    expect(isWhisperModelId('../../etc/passwd')).toBe(false)
    expect(isWhisperModelId('toString')).toBe(false)
  })
})

describe('whisper-server release pin', () => {
  it('names a sha256 for every per-platform zip and keeps upstream binary names', () => {
    for (const [key, asset] of Object.entries(release.assets)) {
      expect(asset.sha256, key).toMatch(/^[a-f0-9]{64}$/)
      const [platform, arch] = key.split('-') as [NodeJS.Platform, string]
      const output = 'output' in asset ? asset.output : asset.binary
      expect(output).toBe(whisperServerBinaryName(platform, arch))
    }
  })
})

describe('buildWhisperServerArgs', () => {
  it('includes VAD flags when enabled and a model path is given', () => {
    const args = buildWhisperServerArgs({
      modelPath: '/tmp/model.bin',
      port: 8180,
      language: 'auto',
      vadEnabled: true,
      vadModelPath: '/tmp/ggml-silero-v5.1.2.bin',
      vadConfig: {
        threshold: 0.3,
        minSpeechDurationMs: 180,
        minSilenceDurationMs: 250,
        maxSpeechDurationS: 24,
        speechPadMs: 120,
        samplesOverlap: 0.42,
      },
    })
    expect(args).toEqual([
      '--model',
      '/tmp/model.bin',
      '--host',
      '127.0.0.1',
      '--port',
      '8180',
      '--language',
      'auto',
      '--max-len',
      '4096',
      '--vad',
      '--vad-model',
      '/tmp/ggml-silero-v5.1.2.bin',
      '--vad-threshold',
      '0.3',
      '--vad-min-speech-duration-ms',
      '180',
      '--vad-min-silence-duration-ms',
      '250',
      '--vad-max-speech-duration-s',
      '24',
      '--vad-speech-pad-ms',
      '120',
      '--vad-samples-overlap',
      '0.42',
    ])
  })

  it('omits VAD without a VAD model, binds to loopback and defaults to auto language', () => {
    const args = buildWhisperServerArgs({ modelPath: '/m.bin', port: 8181, vadEnabled: true })
    expect(args).not.toContain('--vad')
    expect(args[args.indexOf('--host') + 1]).toBe('127.0.0.1')
    expect(args[args.indexOf('--language') + 1]).toBe('auto')
    expect(Number(args[args.indexOf('--max-len') + 1])).toBeGreaterThanOrEqual(4096)
    expect(args).not.toContain('--no-timestamps')
  })

  it('passes the secret route prefix to the server', () => {
    const args = buildWhisperServerArgs({ modelPath: '/m.bin', port: 8181, requestPath: '/abc' })
    expect(args[args.indexOf('--request-path') + 1]).toBe('/abc')
    expect(buildWhisperServerArgs({ modelPath: '/m.bin', port: 8181 })).not.toContain(
      '--request-path',
    )
  })

  it('pins the measured anti-hallucination thresholds', () => {
    expect(INFERENCE_DECODER_FIELDS).toEqual({ entropy_thold: '2.8', logprob_thold: '-1.25' })
  })
})

describe('thread and timeout resolution', () => {
  it('honours explicit and env threads and auto-tunes on big machines', () => {
    expect(resolveWhisperThreads({ threads: 6 }, { availableParallelism: 16 }).threads).toBe(6)
    expect(
      resolveWhisperThreads({}, { availableParallelism: 16, env: { WHISPER_THREADS: '3' } })
        .threads,
    ).toBe(3)
    expect(resolveWhisperThreads({}, { availableParallelism: 16, env: {} })).toMatchObject({
      threads: 12,
      source: 'auto',
    })
    expect(resolveWhisperThreads({}, { availableParallelism: 4, env: {} }).threads).toBeNull()
  })

  it('scales the request timeout with audio length inside its floor and ceiling', () => {
    expect(computeTranscriptionTimeoutMs(5)).toBe(300000)
    expect(computeTranscriptionTimeoutMs(60)).toBe(600000)
    expect(computeTranscriptionTimeoutMs(Number.NaN)).toBe(3600000)
  })

  it('clamps VAD settings to their limits', () => {
    expect(sanitizeWhisperVadConfig({ threshold: 5, speechPadMs: 'x' })).toMatchObject({
      threshold: 0.95,
      speechPadMs: 100,
    })
  })
})

describe('WAV checks', () => {
  it('accepts only 16 kHz mono PCM16', () => {
    expect(isPcm16Mono16kWav(wav(16000, 1))).toBe(true)
    expect(isPcm16Mono16kWav(wav(44100, 1))).toBe(false)
    expect(isPcm16Mono16kWav(wav(16000, 2))).toBe(false)
    expect(isPcm16Mono16kWav(new TextEncoder().encode('not audio at all, really'))).toBe(false)
    expect(parseWavFormat(wav(16000, 1))).toEqual({
      audioFormat: 1,
      channels: 1,
      sampleRate: 16000,
      bitsPerSample: 16,
    })
  })
})

describe('verified downloads', () => {
  it('never replaces an installed file with bytes that fail the hash', async () => {
    const dest = join(tempDir(), 'model.bin')
    writeFileSync(dest, 'working model')
    await expect(
      downloadFile('https://example.com/model', dest, {
        transport: fakeTransport(Buffer.from('corrupted')),
        userAgent: 'test',
        expectedSha256: digest('correct'),
        maxRetries: 0,
      }),
    ).rejects.toThrow(/SHA-256/)
    expect(readFileSync(dest, 'utf8')).toBe('working model')
    expect(existsSync(`${dest}.tmp`)).toBe(false)
  })

  it('hashes the whole resumed temp file before installing it', async () => {
    const dest = join(tempDir(), 'model.bin')
    writeFileSync(`${dest}.tmp`, 'prefix')
    await downloadFile('https://example.com/model', dest, {
      transport: fakeTransport(Buffer.from('suffix'), 6),
      userAgent: 'test',
      expectedSha256: digest('prefixsuffix'),
      maxRetries: 0,
    })
    expect(readFileSync(dest, 'utf8')).toBe('prefixsuffix')
  })

  it('fails corrupted resumed bytes even when the fetched suffix is right', async () => {
    const dest = join(tempDir(), 'model.bin')
    writeFileSync(`${dest}.tmp`, 'broken')
    await expect(
      downloadFile('https://example.com/model', dest, {
        transport: fakeTransport(Buffer.from('suffix'), 6),
        userAgent: 'test',
        expectedSha256: digest('prefixsuffix'),
        maxRetries: 0,
      }),
    ).rejects.toThrow(/SHA-256/)
    expect(existsSync(dest)).toBe(false)
  })

  it('refuses to start without a valid expected hash', async () => {
    const dest = join(tempDir(), 'model.bin')
    await expect(
      downloadFile('https://example.com/model', dest, {
        transport: fakeTransport(Buffer.from('x')),
        userAgent: 'test',
        expectedSha256: '',
      }),
    ).rejects.toThrow(/SHA-256/)
  })

  it('verifies reused files against the expected digest', async () => {
    const file = join(tempDir(), 'f.bin')
    writeFileSync(file, 'archive')
    await verifyFileSha256(file, digest('archive'))
    await expect(verifyFileSha256(file, digest('other'))).rejects.toThrow(/SHA-256/)
  })
})

describe('WhisperManager', () => {
  const manager = () =>
    new WhisperManager({
      modelsDir: () => tempDir(),
      serverManager: new WhisperServerManager({ binaryCandidates: () => [] }),
      transport: fakeTransport(Buffer.alloc(0)),
      userAgent: 'test',
    })

  it('parses whisper-server and CLI results and treats blank audio as no speech', () => {
    const m = manager()
    expect(m.parseWhisperResult({ text: ' Hello\n world ' })).toEqual({
      success: true,
      text: 'Hello world',
    })
    expect(m.parseWhisperResult({ transcription: [{ text: 'a' }, { text: 'b' }] })).toEqual({
      success: true,
      text: 'ab',
    })
    expect(m.parseWhisperResult({ text: '[BLANK_AUDIO]' }).success).toBe(false)
    expect(m.parseWhisperResult({ error: 'boom' })).toMatchObject({
      success: false,
      error: 'invalid_response',
    })
  })

  it('rejects unknown model names before touching the disk', () => {
    expect(() => manager().getModelPath('../x' as never)).toThrow(/Invalid model name/)
  })

  it('reports a missing server binary before anything else', async () => {
    await expect(
      manager().transcribeLocalWhisper(wav(16000, 1), { model: 'tiny' }),
    ).rejects.toMatchObject({ code: 'NO_SERVER' })
  })
})

describe('whisper-server access', () => {
  it('makes a fresh unguessable route prefix for every start', () => {
    const a = newRequestPath()
    expect(a).toMatch(/^\/[0-9a-f]{32}$/)
    expect(newRequestPath()).not.toBe(a)
  })

  it("counts only whisper-server's own ok answer as healthy", () => {
    expect(isHealthyResponse(200, '{"status":"ok"}')).toBe(true)
    expect(isHealthyResponse(503, '{"status":"loading model"}')).toBe(false)
    expect(isHealthyResponse(200, '<html>another app</html>')).toBe(false)
    expect(isHealthyResponse(200, '{"status":"loading model"}')).toBe(false)
    expect(isHealthyResponse(404, '')).toBe(false)
  })

  it('picks a free loopback port the system assigns', async () => {
    const manager = new WhisperServerManager({ binaryCandidates: () => [] })
    const port = await manager.findAvailablePort()
    expect(port).toBeGreaterThan(0)
    expect(port).toBeLessThan(65536)
  })

  it('checks health under the secret prefix only', async () => {
    const seen: string[] = []
    const server = http.createServer((req, res) => {
      seen.push(req.url ?? '')
      if (req.url === '/secret/health') res.end('{"status":"ok"}')
      else res.writeHead(404).end()
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    try {
      const manager = new WhisperServerManager({ binaryCandidates: () => [] })
      manager.port = (server.address() as AddressInfo).port
      manager.requestPath = '/secret'
      expect(await manager.checkHealth()).toBe(true)
      manager.requestPath = '/other'
      expect(await manager.checkHealth()).toBe(false)
      expect(seen).toEqual(['/secret/health', '/other/health'])
    } finally {
      await new Promise((resolve) => server.close(resolve))
    }
  })
})

describe('model path on Windows', () => {
  it('starts in the model folder when the path has characters outside ASCII', () => {
    expect(
      modelLaunch(
        'C:\\Users\\김민지\\AppData\\Roaming\\App\\whisper-models\\ggml-base.bin',
        'C:\\bin',
        'win32',
      ),
    ).toEqual({
      modelArg: 'ggml-base.bin',
      cwd: 'C:\\Users\\김민지\\AppData\\Roaming\\App\\whisper-models',
    })
  })

  it('keeps the full path for ASCII paths and other platforms', () => {
    expect(modelLaunch('C:\\Users\\emma\\m\\ggml-base.bin', 'C:\\bin', 'win32')).toEqual({
      modelArg: 'C:\\Users\\emma\\m\\ggml-base.bin',
      cwd: 'C:\\bin',
    })
    expect(modelLaunch('/Users/김민지/m/ggml-base.bin', '/bin', 'darwin')).toEqual({
      modelArg: '/Users/김민지/m/ggml-base.bin',
      cwd: '/bin',
    })
  })
})

describe.skipIf(process.platform === 'win32')('stale server after a crash', () => {
  /** a stand-in "whisper-server" that just waits, started like the real one */
  function fakeServer(dir: string, port: number) {
    const binary = join(dir, 'whisper-server-test')
    writeFileSync(binary, '#!/bin/sh\nsleep 30\n', { mode: 0o755 })
    const child = spawn(binary, ['--model', 'm.bin', '--port', String(port)], { stdio: 'ignore' })
    return { binary, child }
  }
  const exited = (child: ChildProcess) =>
    new Promise<NodeJS.Signals | null>((resolve) => child.once('exit', (_c, sig) => resolve(sig)))
  const started = () => new Promise((resolve) => setTimeout(resolve, 200))

  it('kills the recorded server and removes the record', async () => {
    const dir = tempDir()
    const { binary, child } = fakeServer(dir, 41234)
    await started()
    const file = join(dir, 'whisper-server.pid')
    writeFileSync(file, JSON.stringify({ pid: child.pid, binary, port: 41234 }))
    const exit = exited(child)
    expect(await reapStaleWhisperServer(file)).toBe(true)
    expect(await exit).toBe('SIGKILL')
    expect(existsSync(file)).toBe(false)
  })

  it('leaves a process alone that is not the recorded server', async () => {
    const dir = tempDir()
    const { binary, child } = fakeServer(dir, 41235)
    await started()
    try {
      // same pid, other port: a reused pid or another copy, not ours
      expect(await isRecordedServer({ pid: child.pid!, binary, port: 9 })).toBe(false)
      expect(
        await isRecordedServer({ pid: child.pid!, binary: '/x/other-binary', port: 41235 }),
      ).toBe(false)
      const file = join(dir, 'whisper-server.pid')
      writeFileSync(file, JSON.stringify({ pid: child.pid, binary: '/x/other', port: 41235 }))
      expect(await reapStaleWhisperServer(file)).toBe(false)
      expect(child.exitCode).toBeNull()
      expect(child.signalCode).toBeNull()
      expect(existsSync(file)).toBe(false)
    } finally {
      child.kill('SIGKILL')
    }
  })
})
