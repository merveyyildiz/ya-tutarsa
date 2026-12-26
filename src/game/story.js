import { LEN } from '../world/river.js';

/* Bilgi kartları: rakamlar ve tarihler kaynaklarla doğrulanmış, tartışmalı olanlar yumuşatılmıştır. */
export const STOPS = [
  { id: 'adalar', name: 'Adalar', s: 345, hint: 'Beyaz köprüyü kadraja al', at: [296, 338], fact: 'Porsuk’un şehir merkezinden geçen kafeli, köprülü kıyısı. Gezi tekneleri ve gondollar 2009’dan beri burada yolcu taşıyor. Porsuk, yaklaşık 448 kilometreyle Sakarya’nın en uzun kolu.' },
  { id: 'devrim', name: 'Devrim Arabası', s: 545, side: 'sol', hint: 'Cam köşkteki krem rengi otomobil', fact: '1961’de Eskişehir Demiryolu Fabrikaları’nda, yaklaşık dört buçuk ayda, dört prototip olarak üretildi. 29 Ekim 1961’de Ankara’da benzini bitip yolda kaldı. Bugün Eskişehir’de müzede duruyor.' },
  { id: 'odunpazari', name: 'Odunpazarı Evleri', s: 772, side: 'sol', hint: 'Yamaçtaki renkli, cumbalı evler', fact: 'Ahşap karkaslı, cumbalı Osmanlı evlerinin mahallesi. Eskişehir’in en eski yerleşimlerinden biri ve UNESCO Dünya Mirası Geçici Listesi’nde.' },
  { id: 'omm', name: 'Odunpazarı Modern Müze', s: 800, side: 'sağ', hint: 'Üst üste dizilmiş ahşap kutular', fact: 'OMM 2019’da açıldı. Kengo Kuma’nın ekibi, birbirine geçen ahşap kirişlerle hem eski evlere hem de semte adını veren odun pazarına selam verdi.' },
  { id: 'kursunlu', name: 'Kurşunlu Külliyesi', s: 912, side: 'sol', hint: 'Kurşun kubbe ve tek minare', fact: 'Çoban Mustafa Paşa’nın 16. yüzyılın başında yaptırdığı külliye. Adını kurşun kaplı kubbesinden alıyor. Lületaşı Müzesi de bu avluda.' },
  { id: 'kentpark', name: 'Kentpark Plajı', s: 1091, side: 'sağ', hint: 'Bozkırın ortasındaki kumsal', fact: 'Denizi olmayan şehrin plajı. Kentpark’taki yapay plaj, Türkiye’nin ilk yapay plajı olarak anılıyor. Şemsiye, kum, cankurtaran: eksiği yok.' },
  { id: 'masal', name: 'Masal Şatosu', s: 1312, side: 'sol', hint: 'Sivri külahlı kuleler', fact: 'Sazova Parkı’nın simgesi. Kuleleri, Türkiye’nin farklı şehirlerindeki tarihî kulelerden esinleniyor. Parkın göletinde bir de korsan gemisi var.' },
  { id: 'selale', name: 'Şelale Park', s: 1542, side: 'sağ', hint: 'Tepeden inen su ve yel değirmeni', fact: 'Odunpazarı’nın üstündeki tepede kurulu. Yapay şelalesi, yel değirmeni ve bütün şehri gören terasıyla Eskişehir’e en güzel buradan bakılır.' },
  { id: 'yazilikaya', name: 'Yazılıkaya, Midas Anıtı', s: LEN, hint: 'Gölün sonundaki oymalı kaya', fact: 'Frig ustalarının kayaya oyduğu 17 metrelik cephe, MÖ 8.–6. yüzyıllardan kalma. Adını üstündeki yazıtta geçen “Midai” sözcüğünden alıyor.' },
];

export const PEOPLE = { hoca: 'Nasreddin Hoca', mico: 'Miço', elif: 'Elif', cemal: 'Cemal Usta', hasan: 'Hasan Usta', gulnar: 'Gülnar Nine', can: 'Korsan Can', midas: 'Kral Midas' };
export const VOICE = { hoca: 150, mico: 330, elif: 270, cemal: 125, hasan: 140, gulnar: 215, can: 380, midas: 112 };

export const PAX = [
  { id: 'cemal', s: 560, side: -1, say: [['cemal', 'Kaptan, bir kişilik yer var mı? Kırk yıl lokomotif sürdüm, bir kere tekneye binmedim.'], ['mico', 'Buyur ustam. Bizde ray yok, serbest.'], ['cemal', 'Şu camın içindeki Devrim. Rahmetli ustam kaportasını elle dövdü. Yürüdü mü? Yürüdü! Ama benzin koymayı unutmuşlar.'], ['hoca', 'Eşeğin faydası bu işte. Yolda durur, otlar, devam eder.']] },
  { id: 'hasan', s: 772, side: -1, say: [['hasan', 'Selam kaptan. Lületaşı ustasıyım. Sepetim suya düştü, taşlarım nehre dağıldı.'], ['mico', 'Taş suya düşerse batar, ustam.'], ['hasan', 'Bu batmaz. Kurusu suda yüzer. Frenkler boşuna “deniz köpüğü” dememiş.'], ['hoca', 'Yüzen taş varsa, tutan maya da vardır.']] },
  { id: 'gulnar', s: 1024, side: 1, say: [['gulnar', 'Yer açın yavrum, sepet sıcak. Çibörek getirdim, dedemin Kırım’dan getirdiği tarif.'], ['elif', 'Gülnar Nine, bir tane alabilir miyim?'], ['gulnar', 'Al ama suyunu akıtma. Akıtana ikincisi yok.'], ['cemal', 'Plaja da varıyoruz. Bozkırda plaj! Bizim zamanımızda deniz diye Ankara trenini beklerdik.']] },
  { id: 'can', s: 1286, side: -1, say: [['can', 'Tekneye el koyuyorum! Ben Korsan Can!'], ['mico', 'Biletin var mı?'], ['can', 'Yarım bilet.'], ['hoca', 'Korsanın da yarımı makbuldür. Geç otur evlat.']] },
  { id: 'midas', s: LEN - 96, side: -1, say: [['midas', 'Durun faniler. Ben Midas. Frigya kralı. Yanınıza oturabilir miyim?'], ['mico', 'Tabii kralım. Şey... kulaklarınız...'], ['midas', 'Kulaklarımdan kimseye bahsetmeyeceksin.'], ['mico', '(suya eğilir) Midas’ın kulakları eşek kulakları!'], ['hoca', 'Üzülme kralım. Ömrümün en iyi sohbetlerini eşeğimle ettim.']] },
];

export const LINES = {
  intro: [['mico', 'Hoş geldin kaptan! Ben Miço. Evet, porsuğum. Çayın adı da Porsuk. Karışmasın diye bana Miço derler.'], ['hoca', 'Kolay gelsin evlat. Şu kazana dikkat, içinde yoğurt mayası var. Porsuk’a çalacağım.'], ['mico', 'Hocam, çay maya tutar mı hiç?'], ['hoca', 'Ya tutarsa?'], ['elif', 'Kaptan, ben Elif. Dokuz pulluk bir Eskişehir serisi yapıyorum. Fotoğrafları senin teknenden çekeceğiz. İlki Adalar’daki beyaz köprü!']],
  afterPhoto: {
    adalar: [['elif', 'İlk pul hazır! Aslanlar bile poz verdi.'], ['hoca', 'Bir hatıra, bir kaşık. Ben de kazana ekledim.'], ['mico', 'Köprülerin tam ortasından geç kaptan. Kenarlar alçak, şapkam yeni.']],
    devrim: [['cemal', 'Karakurt’u da gördünüz mü? O da bizim. İlk yerli buharlılardan.'], ['hoca', 'Bir kaşık da Devrim için.']],
    odunpazari: [['hasan', 'Şu mavi panjurlu evde doğdum. Cumbadan bakınca Porsuk’u görürdük.'], ['hoca', 'Sivrihisar’dan kalkıp buraya pazara gelirdik. Pazar kurulurdu, pazarlık ayakta kalırdı.']],
    omm: [['hoca', 'Maşallah, kışlık odunu ne güzel istiflemişler.'], ['elif', 'Hocam, orası modern sanat müzesi.'], ['hoca', 'E ben de sanatlı istif dedim.']],
    kursunlu: [['hasan', 'O avluda taş oyarım. Kubbenin kurşunu yağmurda başka parlar.'], ['hoca', 'Bir kaşık daha. Kazan kıvama geliyor.']],
    kentpark: [['gulnar', 'Güneş de batıyor. Yiyin çocuklar, akşam serini acıktırır.'], ['mico', 'Denizi olmayan şehirde kaptanlık yapıyorum. Annem gurur duyuyor.']],
    masal: [['can', 'Orada bir ejderha var. Gerçek ejderha. Yani... mekanik ama gerçek.'], ['hoca', 'Masal dediğin de öyledir evlat. Uydurma ama gerçek.']],
    selale: [['gulnar', 'Aya bakın hele. Çibörek gibi.'], ['elif', 'Sekiz pul oldu. Son pul vadide, Frigler’de.'], ['mico', 'Işıklar bitti kaptan. Fenerleri takip et.']],
    yazilikaya: [['midas', 'Üç bin yıla yaklaştık. İlk defa biri iyi tarafımdan çekti.']],
  },
  approach: { odunpazari: [['elif', 'Sağda ahşap müze, solda renkli evler. İkisi de seride var, acele etme.']], masal: [['can', 'Işıkları yandı! Şatomun ışıkları yandı!']], yazilikaya: [['mico', 'Kaya bu kadar düzgün yontulur mu... Adamlar cetvelle doğmuş.']] },
  bump: [['mico', 'Kıyı kaptan, kıyı!'], ['hoca', 'Evlat, suyun ortası da var.'], ['mico', 'Boyayı daha yeni sürdüm.'], ['cemal', 'Tramvayda böyle şeyler olmazdı.'], ['gulnar', 'Çibörekler döküldü yavrum!'], ['can', 'Bir daha! Bir daha!']],
  stone: [['mico', 'Suda yüzen bir taş! Lületaşı bu. Topla kaptan, sahibi çıkar.']],
  duck: [['mico', 'Ördeklere korna çalma, alınıyorlar.']],
  missing: [['elif', 'Kaptan, seride eksik pul var. Haritayı açıp geri dönelim.']],
  finale: [['elif', 'Dokuz pul tamam! Albüm doldu.'], ['hoca', 'Kazan da doldu. Her fotoğrafta bir kaşık hatıra kattım.'], ['mico', 'Hocam, çay maya tutmaz dedik ya...'], ['hoca', 'Sütün mayası yoğurt, şehrin mayası hatıradır evlat. Bir deneyelim. Ya tutarsa?']],
  sky: [[4, 'mico', 'TUTTU! Hocam, Porsuk yoğurt oldu!'], [11, 'hoca', 'Yedi yüz yıldır söylüyorum. Dinleyen yok ki.'], [19, 'cemal', 'Kaptan, uçuyoruz! Benzin koydunuz mu?'], [27, 'elif', 'Samanyolu’nun üstündeyiz. İngilizcesi “süt yolu”.'], [35, 'hoca', 'Az beklemişler. Yoğurt yolu olacaktı.'], [43, 'can', 'Şatom! Şatomda havai fişek var!'], [53, 'midas', 'Dokunsam altın olur mu?'], [59, 'hoca', 'Sakın! Yoğurt altından kıymetli.'], [67, 'gulnar', 'Aya yanaş kaptan, bir ısırık alacağım.'], [76, 'hasan', 'Odunpazarı yukarıdan oyma gibi. Tek tek işlemişler.'], [86, 'mico', 'Adalar göründü! Sıkı tutunun, suya iniyoruz!']],
  home: [['hoca', 'Tutmaz dediler, tuttu. Demek ki neymiş?'], ['mico', 'Denemek lazımmış, Hocam.'], ['elif', 'Seri tamamlandı. Dümen artık senin kaptan. İstersen uç, istersen yüz.']],
};
export const RANKS = [[0, 'Miço yardımcısı'], [16, 'Dümenci'], [26, 'Porsuk Kaptanı'], [38, 'Adalar Reisi'], [50, 'Ya Tutarsa Reisi']];
