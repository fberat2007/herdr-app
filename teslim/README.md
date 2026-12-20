# Herdr App için Attention Queue

**Katkı sahibi** [fberat2007](https://github.com/fberat2007) · **Geliştirme tarihi** 14 Aralık 2026 · **Doğrulama** 20 Aralık 2026

[Asıl proje](https://github.com/herdrdev/herdr-app) · [Fork](https://github.com/fberat2007/herdr-app) · [Kaynak değişikliği](https://github.com/fberat2007/herdr-app/commit/53df089fc11b23c800c4450ee26bd6675dd006dc) · [Patch](attention-queue.patch) · [Türkçe demo](../examples/attention-queue/demo.html)

## Problem ve katkı

Birden fazla kodlama ajanı aynı anda kullanıcıdan yanıt beklediğinde hangi terminale önce bakılacağı belirsizleşir. Herdr’ın mevcut ajan paneli hiyerarşi ve öncelik bilgilerini gösterir. Geliştirdiğim bağımsız yan panel bu bilgilere bekleyenlerin sayısını, bekleme süresini ve tekrar sıklığını ekler.

[Herdr #1789](https://github.com/herdrdev/herdr-app/issues/1789) ayrı paneli olmayan bir alt ajanın kullanıcı yanıtı beklerken gözden kaçabildiğini bildirir. Bu kayıt benzer bir ihtiyacı örnekler. Mod alt ajanı görünür kılar. Kaydın talep ettiği sesli uyarıyı ve açılır bildirimi sağlamaz, bu nedenle kaydın çözüldüğünü iddia etmiyorum.

## Çalışma biçimi

1. Mod canlı terminalleri okur, yalnızca yanıt bekleyenleri görünür en üst atalarına göre gruplar. Döngü oluşursa döngüdeki alfabetik olarak en küçük adresi kök seçer.
2. Önce daha fazla üyesi bekleyen grup gelir. Eşitlikte bekleme süresi ve ardından kök adresi belirleyicidir. Beş dakikaya ulaşan gruplar süresi en uzun olandan başlayarak öne geçer.
3. Son 120 saniyede en az üç kez beklemeye giren terminal işaretlenir. Kesintisiz bekleyiş tek giriş sayılır. Liste beş saniyede bir yenilenir.
4. Kullanıcı bir satır seçtiğinde mod ilgili panele odaklanır veya ayrı paneli olmayan terminalin önizlemesini açar. Terminale komut göndermez.

Örneğin iki terminali birer dakikadır bekleyen A grubu, tek terminali dört dakikadır bekleyen B grubunun önündedir. B beş dakikaya ulaşınca ilk sıraya geçer. Böylece küçük bir grubun uzun bekleyişi de görünür olur.

## Doğrulama

| Kontrol | Sonuç |
|---|---|
| Kuyruk mantığı | 18/18 test geçti. V8 üzerinde Node test ve doğrulama işlevleri yerine uyumlu bir çalıştırıcı kullanıldı. |
| Sınır durumları | 120 saniye ve 5 dakika eşikleri, döngüler, kayıp üst terminal, adresin yeniden kullanımı ve saatin geri alınması sınandı. |
| Patch | Temiz Git deposunda `git apply --check` ve `git apply --index` başarılı oldu. Eklenen 7 dosyanın Git nesne kimlikleri kaynak commit ile eşleşti. Toplam 497 satır eklendi. |
| Uygulama içi çalışma | Herdr arayüzünde tıklama, odaklama ve önizleme denenmedi. Node.js 24 ile yerel test ve tam uygulama derlemesi yapılmadı. |

Bekleme süresi ilk gözlemden başlar. Panel yeniden yüklenince geçmiş silinir. İki yenileme arasındaki kısa geçişler gözden kaçabilir. Süre eşikleri tasarım tercihleridir.

## Patch’i yeniden uygulama

[Patch dosyasını](attention-queue.patch) ham biçimde indirip boş bir çalışma klasörüne kaydedin. Aşağıdaki komutlar kaynak değişikliğinden önceki sürümü ayrı bir klasöre alır. Modu zaten içeren fork üzerinde patch’i ikinci kez uygulamayın.

```sh
git clone https://github.com/herdrdev/herdr-app.git herdr-check
cd herdr-check
git switch --detach 3b155aa71d8945d8fc3c5fbeb2be9ac711ce7885
git apply --check ../attention-queue.patch
git apply ../attention-queue.patch
cd examples/attention-queue
node --test queue.test.mjs
```

Son komut için Node.js 24 gerekir. Çevrimdışı örneği görmek için aynı klasördeki `demo.html` dosyasını tarayıcıda açın. Örnek sentetik veri kullanır.

## Yayın

[Katkı rehberi](https://github.com/herdrdev/herdr-app/blob/master/CONTRIBUTING.md) yeni özelliklerin bağımsız mod olarak paylaşılmasını önerir. Bu nedenle mod ve patch herkese açık fork üzerinde yayımlandı. Ana projeye çekme isteği açılmadı.
