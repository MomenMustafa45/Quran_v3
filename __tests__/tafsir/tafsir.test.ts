import {
  decodeEntities,
  parseTafsirHtml,
  tafsirPlainText,
} from '../../src/services/tafsir/tafsirText';
import {
  createTafsirClient,
  TafsirFetch,
} from '../../src/services/tafsir/tafsirClient';
import { getAyahLocation } from '../../src/audio/quranAudioIndex';

// Real responses (shortened) from api.quran.com.
const MUYASSAR_1_1 =
  'أبتدئ قراءة القرآن باسم الله مستعينا به، <span class="green">(اللهِ)</span> علم على الرب، <span class="green">(الرَّحْمَنِ)</span> ذي الرحمة العامة.';
const BAGHAWI_18_2 =
  '<p lang="ar" class="ar "><span class="arabic qpc-hafs">" قيما "</span> أي : مستقيما .<span class="blue"> قال ابن عباس :</span> عدلا .</p><p>وقيل: &quot;قيما&quot; على الكتب.</p>';

describe('tafsir text', () => {
  it('marks the Quranic words Al-Muyassar explains', () => {
    const [paragraph] = parseTafsirHtml(MUYASSAR_1_1);
    expect(paragraph).toEqual([
      { kind: 'plain', text: 'أبتدئ قراءة القرآن باسم الله مستعينا به، ' },
      { kind: 'quran', text: '(اللهِ)' },
      { kind: 'plain', text: ' علم على الرب، ' },
      { kind: 'quran', text: '(الرَّحْمَنِ)' },
      { kind: 'plain', text: ' ذي الرحمة العامة.' },
    ]);
  });

  it('keeps paragraphs, quotes and glosses, and decodes entities', () => {
    const paragraphs = parseTafsirHtml(BAGHAWI_18_2);
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0].map(s => s.kind)).toEqual([
      'quran',
      'plain',
      'note',
      'plain',
    ]);
    expect(tafsirPlainText(paragraphs)).toBe(
      '" قيما " أي : مستقيما . قال ابن عباس : عدلا .\n\nوقيل: "قيما" على الكتب.',
    );
  });

  it('drops unknown markup and never keeps tags', () => {
    const paragraphs = parseTafsirHtml(
      '<div><b>نص</b> <img src=x onerror=alert(1)> <a href="#">رابط</a></div>',
    );
    expect(tafsirPlainText(paragraphs)).toBe('نص رابط');
  });

  it('handles empty text and stray entities', () => {
    expect(parseTafsirHtml('')).toEqual([]);
    expect(decodeEntities('&#1575;&#x644; &unknown; &amp;')).toBe(
      'ال &unknown; &',
    );
  });
});

describe('ayah location', () => {
  it('maps ayah ids to sura, ayah and page', () => {
    expect(getAyahLocation(1)).toEqual({ sura: 1, ayah: 1, page: 1 });
    expect(getAyahLocation(262)).toEqual({ sura: 2, ayah: 255, page: 42 });
    expect(getAyahLocation(6236)).toEqual({ sura: 114, ayah: 6, page: 604 });
    expect(getAyahLocation(0)).toBeNull();
    expect(getAyahLocation(6237)).toBeNull();
  });
});

describe('tafsir client', () => {
  const makeClient = (respond: () => Promise<any>) => {
    const saved = new Map<string, string>();
    const doFetch = jest.fn(
      respond,
    ) as unknown as jest.MockedFunction<TafsirFetch>;
    const client = createTafsirClient(
      { get: k => saved.get(k), set: (k, v) => saved.set(k, v) },
      doFetch,
    );
    return { client, doFetch, saved };
  };

  const okResponse = (text: string) =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ tafsir: { text } }),
    });

  it('downloads once, then serves the cache', async () => {
    const { client, doFetch, saved } = makeClient(() =>
      okResponse(MUYASSAR_1_1),
    );
    expect(client.getCached(16, 1, 1)).toBeNull();
    const [a, b] = await Promise.all([
      client.load(16, 1, 1),
      client.load(16, 1, 1),
    ]);
    expect(a).toEqual(b);
    expect(a.ok).toBe(true);
    expect(doFetch).toHaveBeenCalledTimes(1);
    expect(doFetch.mock.calls[0][0]).toBe(
      'https://api.quran.com/api/v4/tafsirs/16/by_ayah/1:1',
    );
    expect(saved.get('16/1:1')).toBe(MUYASSAR_1_1);
    expect(client.getCached(16, 1, 1)).not.toBeNull();
    await client.load(16, 1, 1);
    expect(doFetch).toHaveBeenCalledTimes(1);
  });

  it('reports network and server failures without caching them', async () => {
    const offline = makeClient(() => Promise.reject(new TypeError('Network')));
    expect(await offline.client.load(16, 2, 255)).toEqual({
      ok: false,
      reason: 'network',
    });
    expect(offline.saved.size).toBe(0);

    const broken = makeClient(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        json: () => Promise.resolve({}),
      }),
    );
    expect(await broken.client.load(16, 2, 255)).toEqual({
      ok: false,
      reason: 'server',
    });
    // A failure is not remembered: the next try goes to the network again.
    await broken.client.load(16, 2, 255);
    expect(broken.doFetch).toHaveBeenCalledTimes(2);
  });
});
