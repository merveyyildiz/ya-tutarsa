# Ya Tutarsa?

Eskişehir'de, Porsuk Çayı'nda geçen, tarayıcıda oynanan üç boyutlu bir tekne oyunu. Three.js ile yazıldı. Bütün modeller, dokular ve sesler kodla üretilir; dışarıdan hiçbir dosya yüklenmez.

## Çalıştırma

Node.js gerekir.

```
npm install
npm run dev
```

Oyun http://localhost:5190 adresinde açılır.

Tek dosyalık paket için `npm run build` çalıştır. Oyunun tamamı `dist/index.html` içine yazılır; bu dosya sunucu olmadan, doğrudan tarayıcıda açılır.

## Tuşlar

| Tuş | İş |
| --- | --- |
| W A S D / oklar | Sür |
| Shift | Tam yol |
| Fare | Etrafa bak, tekerlekle yakınlaş |
| F | Fotoğraf modu (Boşluk: çek) |
| H | Korna |
| Boşluk / Enter | Konuşmayı ilerlet |
| Tab | Pul albümü ve hızlı yolculuk |
| Esc | Ayarlar |
| R | Tekneyi nehrin ortasına al |
| E / Q | Yüksel / alçal (finalden sonra) |

Dokunmatik ekran ve oyun kolu da desteklenir.

## Klasörler

- `src/core`: gökyüzü, su, dokular, son işleme
- `src/world`: nehir, şehir, simge yapılar, ağaçlar, insanlar
- `src/game`: tekne, hikâye, fotoğraf, final
- `src/ui`, `src/audio.js`: arayüz ve sesler
- `src/debug.js`: yalnızca geliştirme sunucusunda yüklenen sınama yardımcıları

Harita masal ölçeğinde sıkıştırılmıştır: Sazova, Şelale Park ve Yazılıkaya gerçekte Porsuk'un kıyısında değildir.
