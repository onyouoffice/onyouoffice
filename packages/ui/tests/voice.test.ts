// The waveform cases are ported from OpenWhispr's test/components/liveWaveform.test.js
// (MIT, Copyright (c) 2024 OpenWhispr Team, see tools/notices/openwhispr.txt).
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { LANGS } from '@genoffice/i18n'
import { LiveWaveform } from '../src/voice/LiveWaveform'
import { WAVE_QUIET_COLOR, waveBarColor, waveBarVisual } from '../src/voice/live-waveform-math'
import { VOICE_STRINGS, voiceT } from '../src/voice/strings-voice'
import { spliceDictation } from '../src/voice/use-dictation-insert'
import {
  VOICE_CHANNELS,
  VOICE_ENGINES,
  VOICE_MAX_RECORDING_MS,
  VOICE_MAX_WAV_BYTES,
  availableVoiceEngines,
  createVoiceBridge,
  whisperModelGroup,
  type VoiceStatus,
} from '../src/voice/voice-bridge'
import {
  ApiTranscriptionSettings,
  OnyouTranscriptionSettings,
  VoiceEngineSwitch,
  apiNotReady,
  apiProviderName,
} from '../src/voice/VoiceEngineSettings'
import {
  LocalWhisperPicker,
  ModelDetailModal,
  formatWhisperSize,
  modelSummary,
  quantizationLabel,
} from '../src/voice/LocalWhisperPicker'
import type { VoiceBridge, VoiceModelView } from '../src/voice/voice-bridge'
import { encodeWavPcm16 } from '../src/voice/wav-encode'

describe('live waveform', () => {
  it('colors each bar along the token gradient, never with literal colors', () => {
    expect(waveBarColor(0, 40)).toBe(
      'color-mix(in srgb, var(--voice-wave-start), var(--voice-wave-end) 0%)',
    )
    expect(waveBarColor(39, 40)).toContain('var(--voice-wave-end) 100%')
    // A single bar must not divide by zero.
    expect(waveBarColor(0, 1)).toContain('0%')
    expect(WAVE_QUIET_COLOR).toBe('var(--voice-wave-quiet)')
  })

  it('keeps the height/alpha curve as scaleY + layer opacity', () => {
    expect(waveBarVisual(0)).toEqual({ scaleY: 2 / 20, quietOpacity: 0.35, activeOpacity: 0 })
    expect(waveBarVisual(0.13)).toEqual({ scaleY: 2 / 20, quietOpacity: 0.35, activeOpacity: 0 })
    expect(waveBarVisual(0.5)).toEqual({
      scaleY: Math.round(Math.sqrt(0.5) * 20) / 20,
      quietOpacity: 0,
      activeOpacity: 0.55 + 0.45 * 0.5,
    })
    expect(waveBarVisual(1)).toEqual({ scaleY: 1, quietOpacity: 0, activeOpacity: 1 })
  })

  it('renders bars at rest with compositor-only animated properties and no raw colors', () => {
    const html = renderToStaticMarkup(createElement(LiveWaveform, { readLevel: () => 0, bars: 5 }))
    expect(html.split('scaleY(0.1)').length - 1).toBe(5)
    expect(html.split('height:20px').length - 1).toBe(5)
    expect(html.split('var(--voice-wave-quiet);opacity:0.35').length - 1).toBe(5)
    expect(html).not.toMatch(/rgb\(|#[0-9a-f]{3,8}\b/i)
  })
})

describe('WAV encoding', () => {
  it('writes a 16 kHz mono PCM16 header and clamps samples', () => {
    const bytes = encodeWavPcm16(new Float32Array([0, 1, -1, 2]))
    const view = new DataView(bytes.buffer)
    expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe('RIFF')
    expect(new TextDecoder().decode(bytes.subarray(8, 12))).toBe('WAVE')
    expect(view.getUint16(20, true)).toBe(1)
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(16000)
    expect(view.getUint16(34, true)).toBe(16)
    expect(view.getUint32(40, true)).toBe(8)
    expect(bytes.length).toBe(52)
    expect(view.getInt16(46, true)).toBe(0x7fff)
    expect(view.getInt16(48, true)).toBe(-0x8000)
    expect(view.getInt16(50, true)).toBe(0x7fff)
  })
})

describe('spliceDictation', () => {
  it('inserts at the caret with a space like typing', () => {
    expect(spliceDictation('Write a', 7, 7, 'summary')).toEqual({
      next: 'Write a summary',
      caret: 15,
    })
    expect(spliceDictation('ab', 1, 1, 'X')).toEqual({ next: 'a X b', caret: 4 })
    expect(spliceDictation('', 0, 0, 'Hello')).toEqual({ next: 'Hello', caret: 5 })
  })

  it('replaces a selection and leaves existing whitespace alone', () => {
    expect(spliceDictation('Make it red now', 8, 11, 'blue')).toEqual({
      next: 'Make it blue now',
      caret: 12,
    })
  })

  it('joins Chinese and Japanese without a space but spaces Korean words', () => {
    expect(spliceDictation('你好', 2, 2, '世界').next).toBe('你好世界')
    expect(spliceDictation('こんにちは', 5, 5, '世界').next).toBe('こんにちは世界')
    expect(spliceDictation('안녕하세요', 5, 5, '반갑습니다').next).toBe('안녕하세요 반갑습니다')
  })
})

describe('voice strings', () => {
  it('cover every UI language with the zh key set and no empty value', () => {
    const keys = Object.keys(VOICE_STRINGS.zh).sort()
    for (const lang of LANGS) {
      const dict = VOICE_STRINGS[lang] as Record<string, string>
      expect(Object.keys(dict).sort(), lang).toEqual(keys)
      for (const k of keys) expect(dict[k]?.trim(), `${lang}.${k}`).toBeTruthy()
    }
  })

  it('fills the size, model and language placeholders', () => {
    expect(voiceT('en', 'downloadSize', { size: '574 MB' })).toBe('Download (574 MB)')
    expect(voiceT('ko', 'recommendedMac', { language: '한국어' })).toBe(
      '이 Mac과 한국어에 맞춘 추천',
    )
    for (const lang of LANGS) {
      expect(VOICE_STRINGS[lang].downloadSize, lang).toContain('{size}')
      expect(VOICE_STRINGS[lang].recommendedMac, lang).toContain('{language}')
      expect(VOICE_STRINGS[lang].recommendedPc, lang).toContain('{language}')
      expect(VOICE_STRINGS[lang].otherModelsInUse, lang).toContain('{model}')
      expect(VOICE_STRINGS[lang].apiKeySavedHint, lang).toContain('{hint}')
      expect(VOICE_STRINGS[lang].micMac, lang).toContain('{app}')
    }
  })
})

describe('recording limit', () => {
  it('stops a recording before its WAV outgrows what transcription accepts', () => {
    const wavBytes = (VOICE_MAX_RECORDING_MS / 1000) * 16000 * 2 + 44
    expect(wavBytes).toBeLessThan(VOICE_MAX_WAV_BYTES)
    // close to the limit, not minutes short of it
    expect(VOICE_MAX_WAV_BYTES - wavBytes).toBeLessThan(16000 * 2 * 30)
  })

  it('tells the user why it stopped', () => {
    expect(voiceT('en', 'recordingLimit')).toContain('10-minute limit')
    expect(voiceT('ko', 'recordingLimit')).toContain('10분')
  })
})

describe('voice bridge', () => {
  it('maps calls onto the voice channels and unsubscribes progress listeners', async () => {
    const invoke = vi.fn(async () => ({ ok: true }))
    const on = vi.fn()
    const removeListener = vi.fn()
    const bridge = createVoiceBridge({ invoke, on, removeListener })
    const wav = new Uint8Array([1, 2])
    await bridge.transcribe(wav, { language: 'ko' })
    expect(invoke).toHaveBeenCalledWith(VOICE_CHANNELS.transcribe, wav, { language: 'ko' })
    await bridge.download('tiny')
    expect(invoke).toHaveBeenCalledWith(VOICE_CHANNELS.download, 'tiny')
    const off = bridge.onDownloadProgress(() => {})
    expect(on).toHaveBeenCalledWith(VOICE_CHANNELS.progress, expect.any(Function))
    off()
    expect(removeListener).toHaveBeenCalledWith(VOICE_CHANNELS.progress, on.mock.calls[0]?.[1])
  })
})

describe('voice engines', () => {
  it('keeps the reserved Onyou AI slot first and hidden, then on-device, then API', () => {
    expect(VOICE_ENGINES.map((e) => e.id)).toEqual(['onyou', 'local', 'api'])
    expect(availableVoiceEngines()).toEqual(['local', 'api'])
  })

  it('maps the engine and API calls onto their channels', async () => {
    const invoke = vi.fn(async () => ({}))
    const bridge = createVoiceBridge({ invoke, on: vi.fn(), removeListener: vi.fn() })
    await bridge.setEngine('api')
    expect(invoke).toHaveBeenCalledWith(VOICE_CHANNELS.setEngine, 'api')
    await bridge.setApiConfig({ provider: 'groq' })
    expect(invoke).toHaveBeenCalledWith(VOICE_CHANNELS.setApiConfig, { provider: 'groq' })
    await bridge.setApiKey('groq', 'gsk_x')
    expect(invoke).toHaveBeenCalledWith(VOICE_CHANNELS.setApiKey, 'groq', 'gsk_x')
  })

  const view = (over: Partial<VoiceStatus['api']['providers'][number]>) => ({
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-transcribe',
    suggestedModels: [],
    needsBaseUrl: false,
    keyOptional: false,
    keyPlaceholder: '',
    hasKey: false,
    keySource: null,
    ...over,
  })
  const status = (provider: ReturnType<typeof view>, baseUrl = ''): VoiceStatus => ({
    serverAvailable: false,
    platform: 'darwin',
    selectedModel: 'turbo-q5',
    models: [],
    engine: 'api',
    engines: ['local', 'api'],
    api: { provider: provider.id, model: '', baseUrl, providers: [provider] },
  })

  it('says what the online service still needs', () => {
    expect(apiNotReady(status(view({})))).toBe('errNoKey')
    expect(apiNotReady(status(view({ hasKey: true, keySource: 'ai-settings' })))).toBeNull()
    const custom = view({ id: 'custom', label: '', needsBaseUrl: true, keyOptional: true })
    expect(apiNotReady(status(custom))).toBe('errNoUrl')
    expect(apiNotReady(status(custom, 'http://localhost:8000/v1'))).toBeNull()
    expect(apiProviderName('en', status(custom, 'http://localhost:8000/v1'))).toBe('localhost')
    expect(apiProviderName('en', status(custom))).toBe('Custom (OpenAI-compatible)')
  })

  it('names the provider in every online-service error, in every locale', () => {
    const keys = [
      'errNoKey',
      'errAuth',
      'errDenied',
      'errQuota',
      'errRateLimit',
      'errModel',
      'errTooLarge',
      'errBadRequest',
      'errUnavailable',
      'errTimeout',
      'errNetwork',
      'apiBody',
    ] as const
    for (const lang of LANGS) {
      for (const key of keys)
        expect(VOICE_STRINGS[lang][key], `${lang}.${key}`).toContain('{provider}')
    }
  })
})

describe('voice settings popover', () => {
  const provider = (over: Partial<VoiceStatus['api']['providers'][number]> = {}) => ({
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-transcribe',
    suggestedModels: [],
    needsBaseUrl: false,
    keyOptional: false,
    keyPlaceholder: 'sk-…',
    hasKey: false,
    keySource: null,
    keyHint: '',
    reusesAiKey: true,
    ...over,
  })
  const base = (over: Partial<VoiceStatus> = {}): VoiceStatus => ({
    serverAvailable: true,
    platform: 'darwin',
    selectedModel: 'turbo-q5',
    models: [],
    engine: 'local',
    engines: ['local', 'api'],
    api: { provider: 'openai', model: '', baseUrl: '', providers: [provider()] },
    ...over,
  })
  const bridge = {} as VoiceBridge
  const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)

  it('offers two choices, or three with Onyou credits, with the selected one checked', () => {
    const two = render(
      createElement(VoiceEngineSwitch, { lang: 'en', status: base(), onChange: () => {} }),
    )
    expect(two.split('role="radio"').length - 1).toBe(2)
    expect(two).not.toContain('Onyou credits')
    const three = render(
      createElement(VoiceEngineSwitch, {
        lang: 'en',
        status: base({ engines: ['onyou', 'local', 'api'], engine: 'onyou' }),
        onChange: () => {},
      }),
    )
    expect(three.split('role="radio"').length - 1).toBe(3)
    // free choices first, credits last, whatever order main lists them in
    expect(three.indexOf('On this device')).toBeLessThan(three.indexOf('Your API key'))
    expect(three.indexOf('Your API key')).toBeLessThan(three.indexOf('Onyou credits'))
    expect(three).toMatch(
      /aria-checked="true"[^>]*><span[^>]*><\/span><span[^>]*><span[^>]*>Onyou credits/,
    )
  })

  it('names Onyou in messages when the credits engine is chosen', () => {
    expect(apiProviderName('en', base({ engine: 'onyou', onyou: { signedIn: true } }))).toBe(
      'Onyou',
    )
  })

  it('asks a signed-out user to sign in, with a button only when the host can open it', () => {
    const status = base({
      engines: ['onyou', 'local', 'api'],
      engine: 'onyou',
      onyou: { signedIn: false },
    })
    const withButton = render(
      createElement(OnyouTranscriptionSettings, { lang: 'en', status, onSignIn: () => {} }),
    )
    expect(withButton).toContain('uses credits')
    expect(withButton).toContain('>Sign in</button>')
    const without = render(createElement(OnyouTranscriptionSettings, { lang: 'en', status }))
    expect(without).toContain('in Settings')
    expect(without).not.toContain('<button')
    const signedIn = render(
      createElement(OnyouTranscriptionSettings, {
        lang: 'en',
        status: { ...status, onyou: { signedIn: true } },
        onSignIn: () => {},
      }),
    )
    expect(signedIn).not.toContain('Sign in')
  })

  it('fills the model field with the service default and masks a saved key', () => {
    const saved = provider({ hasKey: true, keySource: 'voice', keyHint: '1234' })
    const html = render(
      createElement(ApiTranscriptionSettings, {
        lang: 'en',
        status: base({
          engine: 'api',
          api: { provider: 'openai', model: '', baseUrl: '', providers: [saved] },
        }),
        bridge,
        onStatus: () => {},
      }),
    )
    expect(html).toContain('value="gpt-transcribe"')
    expect(html).toContain('Saved ••••1234')
    expect(html).toContain('>Change</button>')
    expect(html).toContain('>Remove</button>')
    expect(html).not.toContain('type="password"')
  })

  it('says a reused key comes from AI settings, and offers the key field when none is set', () => {
    const reused = provider({ hasKey: true, keySource: 'ai-settings', keyHint: '' })
    const html = render(
      createElement(ApiTranscriptionSettings, {
        lang: 'en',
        status: base({
          engine: 'api',
          api: { provider: 'openai', model: 'whisper-1', baseUrl: '', providers: [reused] },
        }),
        bridge,
        onStatus: () => {},
      }),
    )
    expect(html).toContain('value="whisper-1"')
    expect(html).toContain('from the Models settings')
    expect(html).not.toContain('••••')
    expect(html).toContain('Use another key')
    expect(html).not.toContain('>Remove</button>')
    const none = render(
      createElement(ApiTranscriptionSettings, {
        lang: 'en',
        status: base({ engine: 'api' }),
        bridge,
        onStatus: () => {},
      }),
    )
    expect(none).toContain('type="password"')
    expect(none).toContain('used automatically')
  })

  const model = (id: string, over: Partial<VoiceModelView> = {}): VoiceModelView => ({
    id,
    name: id,
    descriptionKey: 'modelTurbo',
    tierKey: 'tierBalanced',
    sizeMb: 574,
    recommended: false,
    downloaded: false,
    isDownloading: false,
    downloadProgress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    ...over,
  })
  const picker = (models: VoiceModelView[], selectedModel = 'turbo-q5') =>
    render(
      createElement(LocalWhisperPicker, {
        lang: 'en',
        models,
        selectedModel,
        progress: null,
        recommendation: { language: 'ko', device: 'mac' },
        onModelSelect: () => {},
        onDownload: () => {},
        onDelete: () => {},
        onCancelDownload: () => {},
      }),
    )

  it('leads with the primary models and folds the lightweight ones, closed', () => {
    const html = picker([
      model('base'),
      model('turbo-q5', { name: 'Whisper Large v3 Turbo (Q5)', recommended: true }),
      model('large-q5'),
      model('small'),
    ])
    expect(html).toContain('Whisper Large v3 Turbo (Q5)')
    expect(html).toContain('Recommended')
    expect(html).toContain('Picked for Korean on this Mac')
    expect(html).not.toMatch(/Best|Balanced|Fast —/)
    expect(html).toMatch(
      /<details class="voice-more-models"><summary[^>]*>Lightweight &amp; older models \(2\)</,
    )
    const fold = html.indexOf('<details')
    expect(html.indexOf('data-model="turbo-q5"')).toBeLessThan(
      html.indexOf('data-model="large-q5"'),
    )
    expect(html.indexOf('data-model="large-q5"')).toBeLessThan(fold)
    expect(html.indexOf('data-model="base"')).toBeGreaterThan(fold)
    expect(html.indexOf('data-model="small"')).toBeGreaterThan(fold)
  })

  it('opens the fold when a lightweight model is in use or downloaded', () => {
    const inUse = picker(
      [model('turbo-q5', { recommended: true }), model('base', { downloaded: true })],
      'base',
    )
    expect(inUse).toMatch(/<details class="voice-more-models" open="">/)
    expect(inUse).toContain('In use')
    const downloaded = picker([model('turbo-q5'), model('tiny', { downloaded: true })])
    expect(downloaded).toMatch(/<details class="voice-more-models" open="">/)
  })

  it('takes the group from main over the id, and sorts unknown ids into primary', () => {
    expect(whisperModelGroup({ id: 'base' })).toBe('lightweight')
    expect(whisperModelGroup({ id: 'medium-q5' })).toBe('lightweight')
    expect(whisperModelGroup({ id: 'turbo' })).toBe('primary')
    expect(whisperModelGroup({ id: 'base', group: 'primary' })).toBe('primary')
    const html = picker([model('turbo-q5'), model('custom', { group: 'lightweight' })])
    expect(html.indexOf('data-model="custom"')).toBeGreaterThan(html.indexOf('<details'))
  })

  it('shows the recommended model in use with no download button', () => {
    const inUse = picker([
      model('turbo-q5', { recommended: true, downloaded: true }),
      model('base'),
    ])
    expect(inUse).toContain('In use')
    expect(inUse.slice(0, inUse.indexOf('<details'))).not.toContain('>Download<')
  })

  it('makes every row open its details from the mouse or the keyboard', () => {
    const html = picker([model('turbo-q5', { recommended: true }), model('base')])
    expect(html.split('role="button" tabindex="0" aria-haspopup="dialog"').length - 1).toBe(2)
    expect(html.split('voice-model-chevron').length - 1).toBe(2)
  })

  it('keeps the size in its own non-shrinking badge, in MB or GB', () => {
    const html = picker([
      model('turbo-q5', { sizeMb: 574, expectedSizeBytes: 574041195 }),
      model('large-q5', { sizeMb: 1081, expectedSizeBytes: 1081140203 }),
      model('turbo', { sizeMb: 1625, expectedSizeBytes: 1624555275 }),
    ])
    expect(html).toContain('<span class="voice-size-badge" dir="ltr">574 MB</span>')
    expect(html).toContain('<span class="voice-size-badge" dir="ltr">1.08 GB</span>')
    expect(html).toContain('<span class="voice-size-badge" dir="ltr">1.62 GB</span>')
  })

  it("uses main's summary for English and Korean and the translated key otherwise", () => {
    const m = model('turbo-q5', { summaryEn: 'Fast in many languages', summaryKo: '빠른 다국어' })
    expect(modelSummary('en', m)).toBe('Fast in many languages')
    expect(modelSummary('ko', m)).toBe('빠른 다국어')
    expect(modelSummary('de', m)).toBe(voiceT('de', 'modelTurbo'))
    expect(modelSummary('en', model('base'))).toBe(voiceT('en', 'modelTurbo'))
  })
})

describe('formatWhisperSize', () => {
  it('shows whole megabytes under 1000 MB', () => {
    expect(formatWhisperSize(574)).toBe('574 MB')
    expect(formatWhisperSize(78, 77691713)).toBe('78 MB')
    expect(formatWhisperSize(999)).toBe('999 MB')
  })

  it('shows gigabytes with two decimals from 1000 MB, preferring the exact bytes', () => {
    expect(formatWhisperSize(1081, 1081140203)).toBe('1.08 GB')
    expect(formatWhisperSize(1625, 1624555275)).toBe('1.62 GB')
    expect(formatWhisperSize(3100)).toBe('3.10 GB')
    expect(formatWhisperSize(1000)).toBe('1.00 GB')
  })
})

describe('model detail dialog', () => {
  const view = (over: Partial<VoiceModelView> = {}): VoiceModelView => ({
    id: 'turbo-q5',
    name: 'Whisper Large v3 Turbo (Q5)',
    descriptionKey: 'modelTurboQ5',
    tierKey: 'tierBalanced',
    sizeMb: 574,
    recommended: true,
    downloaded: false,
    isDownloading: false,
    downloadProgress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    ...over,
  })
  const dialog = (model: VoiceModelView, lang: 'en' | 'ko' = 'en', isSelected = false) =>
    renderToStaticMarkup(
      createElement(ModelDetailModal, {
        lang,
        model,
        isSelected,
        isCancelling: false,
        onClose: () => {},
        onSelect: () => {},
        onDownload: () => {},
        onCancelDownload: () => {},
      }),
    )

  it('is a labelled modal dialog with the model facts', () => {
    const html = dialog(
      view({
        params: '809M',
        quantization: 'Q5',
        minRamGb: 2,
        fileName: 'ggml-large-v3-turbo-q5_0.bin',
        sha256: 'abc123',
        expectedSizeBytes: 574041195,
      }),
    )
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
    expect(html).toContain('aria-labelledby="voice-model-detail-turbo-q5"')
    expect(html).toContain('Whisper Large v3 Turbo (Q5)')
    expect(html).toContain('OpenAI Whisper · whisper.cpp GGML')
    expect(html).toContain('809M')
    expect(html).toContain('5-bit (Q5)')
    expect(html).toContain('574 MB')
    expect(html).toContain('2 GB RAM or more')
    expect(html).toContain('Accurate for Korean')
    expect(html).toContain('ggml-large-v3-turbo-q5_0.bin')
    expect(html).toContain('SHA-256 verified')
    expect(html).toContain('Download (574 MB)')
  })

  it('links to Hugging Face in a new window, with the default page when main gives none', () => {
    const fallback = dialog(view())
    expect(fallback).toContain(
      '<a class="voice-hf-link" href="https://huggingface.co/ggerganov/whisper.cpp/tree/main" target="_blank" rel="noopener noreferrer">View on Hugging Face ↗</a>',
    )
    const own = dialog(view({ hfPageUrl: 'https://huggingface.co/example/model' }), 'ko')
    expect(own).toContain('href="https://huggingface.co/example/model"')
    expect(own).toContain('Hugging Face에서 보기 ↗')
  })

  it('hides facts main did not send, and offers Use for a downloaded model', () => {
    const html = dialog(view({ downloaded: true }))
    expect(html).not.toContain('Parameters')
    expect(html).not.toContain('SHA-256')
    expect(html).not.toContain('Recommended memory')
    expect(html).toContain('>Use</button>')
    expect(dialog(view({ downloaded: true }), 'en', true)).not.toContain('>Use</button>')
  })

  it('explains each quantization in plain words', () => {
    expect(quantizationLabel('en', view({ quantization: 'Q8' }))).toContain('8-bit')
    expect(quantizationLabel('en', view({ fileName: 'ggml-large-v3-turbo.bin' }))).toContain(
      'Full precision',
    )
    expect(quantizationLabel('ko', view({ fileName: 'ggml-large-v3-q5_0.bin' }))).toContain('5비트')
    expect(quantizationLabel('en', view())).toBeNull()
  })
})
