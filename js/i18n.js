/*
 * i18n.js — arayüz dili (Türkçe / English).
 *
 * Dil seçimi: kullanıcının seçimi (bu tarayıcıda saklanır) > turnuva dosyasındaki "lang" > tarayıcı dili.
 * HTML'de:  data-i18n="anahtar"            → metin
 *           data-i18n-html="anahtar"       → HTML (yalnızca bu dosyadaki sabit metinler)
 *           data-i18n-title / -placeholder / -aria / -alt → nitelikler
 * JS'de:    I18n.t('anahtar', { ad: değer })   → "{ad}" yer tutucuları doldurulur
 *
 * Yeni bir dil eklemek için DICT'e bir blok ekleyin (ve js/bracket.js içindeki TEXT'e).
 * Eksik anahtarlar Türkçeye düşer.
 */
(function () {
  'use strict';

  const KEY = 'fast-tournament:lang';

  const DICT = {
    tr: {
      'lang.name': 'Türkçe',
      // Ortak
      'common.champion': 'Şampiyon',
      'common.audPct': 'Seyirci %',
      'common.juryVotes': 'Jüri oyu',
      'common.pct': '%{v}',
      'common.notReady': '{m}: rakipler henüz belli değil.',
      'common.tieJury': ' (beraberlik, jüri oyu)',
      'common.noWinner': 'Kazanan belirsiz',
      'common.noLive': 'Bu maç için canlı oy yok.',
      'common.storeError': 'Durum kaydedilemedi (tarayıcı depolama alanı dolu olabilir).',
      'common.fetchLive': 'Canlı oyları al',
      'common.confirmWinner': 'Kazananı onayla',
      'common.soundOn': 'Sesi aç',
      'common.soundOff': 'Sesi kapat',
      'key.space': 'Boşluk',

      // Sahne
      'stage.docTitle': 'Sahne · {title}',
      'stage.advance': 'Tura çıktı',
      'stage.qrKicker': 'Seyirci oylaması',
      'stage.qrTitle': 'Telefonunla okut,<br />oyunu ver',
      'stage.qrStep1': 'Kameranı QR koda tut',
      'stage.qrStep2': 'Açılan sayfayı kapatma',
      'stage.qrStep3': 'Her maçta favorine dokun',
      'stage.qrAlt': 'Oylama sayfasının QR kodu',
      'stage.votesN': '{n} oy',
      'stage.voteOffline': 'Oylama bağlantısı yok',
      'stage.nowVoting': 'Şu an oylamada ({m}): ',
      'stage.voteResult': 'Oy sonucu',
      'stage.voteTitle': 'Oy sonucu · {m}',
      'stage.voteHint':
        '<kbd>Enter</kbd> kaydet ve çubukları göster · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> kaydet ve kazananı onayla · <kbd>Esc</kbd> kapat · <kbd>L</kbd> canlı oyları al',
      'stage.shortcuts': 'Kısayollar',
      'stage.audPct': 'Seyirci %{v}',
      'stage.juryN': 'Jüri {n} oy',
      'stage.noFinal': 'Final henüz oynanmadı.',
      'stage.backToMatch': 'Önce maç ekranına dönün (B ya da Boşluk).',
      'stage.playedLater': 'Sonraki turda oynandı ({list}). Değişikliği kontrol panelinden yapın (C).',
      'stage.playedLaterShort': 'Sonraki turda oynandı. Değişikliği kontrol panelinden yapın (C).',
      'stage.soundOff': 'Ses kapalı',
      'stage.soundOn': 'Ses açık',
      'stage.noFullscreen': 'Tam ekran açılamadı.',
      'stage.popupBlocked': 'Açılır pencere engellendi. Kontrol panelini control.html adresinden açın.',
      'stage.voteNeedsMatch': 'Oy girişi için maç ekranına dönün.',
      'stage.enterVotes': 'Seyirci yüzdesi ve/veya jüri oylarını girin.',
      'help.markA': "A'yı kazanan olarak işaretle",
      'help.markB': "B'yi kazanan olarak işaretle",
      'help.next': 'Sonraki maça geç',
      'help.prev': 'Önceki maça dön',
      'help.undo': 'Son işaretlemeyi geri al',
      'help.bracket': 'Eleme ağacını aç/kapat',
      'help.qr': 'Oylama QR ekranını aç/kapat',
      'help.votes': 'Oy sonucu giriş kutusu',
      'help.mute': 'Video sesi aç/kapat',
      'help.fullscreen': 'Tam ekran',
      'help.control': 'Kontrol panelini ayrı pencerede aç',
      'help.lang': 'Dili değiştir (Türkçe / English)',
      'help.help': 'Bu yardımı aç/kapat',
      'bk.title': 'Eleme ağacı',
      'bk.next': 'Sıradaki: {m} · {round} ({done}/{total} oynandı)',
      'bk.partial': 'Ağaç {round} turundan gösteriliyor',

      // Kontrol paneli
      'ctl.title': 'Kontrol paneli',
      'ctl.docTitle': 'Kontrol paneli · {title}',
      'ctl.searching': 'Sahne aranıyor…',
      'ctl.openStage': 'Sahneyi aç',
      'ctl.openStageTip': 'Sahne penceresini aç',
      'ctl.edit': 'Düzenle',
      'ctl.editTip': 'Adayları, görselleri ve videoları düzenle',
      'ctl.prev': '◀ Önceki',
      'ctl.next': 'Sonraki ▶',
      'ctl.nextTip': 'Boşluk / Enter',
      'ctl.stageScreen': 'Sahne ekranı',
      'ctl.vMatch': 'Maç',
      'ctl.vBracket': 'Ağaç',
      'ctl.vQr': 'Oylama QR',
      'ctl.undo': '↶ Geri al',
      'ctl.sound': 'Ses',
      'ctl.exportJson': 'Sonuçları dışa aktar · JSON',
      'ctl.saveArt': 'Görsel ayarlarını kaydet',
      'ctl.saveArtTip': 'Panelden yapılan kadraj ayarlarını turnuva dosyasına kalıcı olarak yazar',
      'ctl.reset': 'Turnuvayı sıfırla',
      'ctl.matches': 'Maçlar',
      'ctl.selected': 'Seçili maç',
      'ctl.showOnStage': 'Sahnede aç',
      'ctl.entryA': 'Aday A',
      'ctl.entryB': 'Aday B',
      'ctl.aWon': 'A kazandı',
      'ctl.bWon': 'B kazandı',
      'ctl.stageImage': 'Sahnedeki görsel',
      'ctl.artReset': 'Sıfırla',
      'ctl.artX': 'Yatay',
      'ctl.artY': 'Dikey',
      'ctl.artZoom': 'Yakınlaştır',
      'ctl.fetchLiveTip': 'Online oylamadaki canlı sonuçları alanlara doldurur',
      'ctl.saveVotes': 'Oyları kaydet · sahnede göster',
      'ctl.clearResult': 'Sonucu temizle',
      'ctl.keysTitle': 'Klavye kısayolları (panel penceresi seçiliyken de çalışır)',
      'ctl.keysHtml':
        '<kbd>←</kbd>/<kbd>→</kbd> sahnedeki maçta A/B kazandı · <kbd>Boşluk</kbd>/<kbd>Enter</kbd> sonraki maç · <kbd>Backspace</kbd> önceki maç · <kbd>U</kbd> geri al · <kbd>B</kbd> eleme ağacı · <kbd>V</kbd> oy girişi · <kbd>M</kbd> ses · <kbd>L</kbd> dil',
      'ctl.rules': 'Kurallar: Puan = (seyirci % + jüri %) / 2. Jüri sayısı tek olmalı (3 ya da 5). Beraberlikte jüri oyu kazanır.',
      'ctl.log': 'Son işlemler',
      'ctl.matchRange': 'Maç {from}{to}',
      'ctl.byesN': '{n} bay',
      'ctl.championIs': 'Şampiyon: {name}',
      'ctl.played': '{done}/{total} maç oynandı',
      'ctl.tagLive': 'SAHNEDE',
      'ctl.tagNext': 'SIRADA',
      'ctl.tagBye': 'bay',
      'ctl.tagWaiting': 'bekliyor',
      'ctl.byeTip': 'Rakibi yok: oynanmadan sonraki tura geçer',
      'ctl.rowTip': 'Tıkla: düzenle · Çift tıkla: sahnede aç',
      'ctl.noOpponent': 'rakipsiz',
      'ctl.onStage': 'sahnedeki maç',
      'ctl.noImage': 'Görsel yok',
      'ctl.logShown': '{m} sahnede açıldı',
      'ctl.logArtReset': '{name}: görsel ayarı sıfırlandı',
      'ctl.calcHint': 'Seyirci yüzdesi ve jüri oylarını girin; kazanan %50/%50 kuralıyla hesaplanır.',
      'ctl.calcAud': 'Seyirci {a} / {b}',
      'ctl.calcJury': 'Jüri {a} / {b}',
      'ctl.calcScore': 'Puan A {a} – B {b}. Kazanan:',
      'ctl.statusDone': 'Sonuç: {name} tura çıktı.',
      'ctl.statusPending': 'Rakipler henüz belli değil.',
      'ctl.statusNext': 'Kazanan {m} maçına ({round}) gider.',
      'ctl.statusPlayed': 'Sonraki turlarda oynandı: {list}. Sonucu değiştirirseniz bunlar silinir.',
      'ctl.logLive': '{m}: canlı oylar alındı',
      'ctl.enterVotesFirst': 'Önce oyları girin.',
      'ctl.logVotes': '{m}: oylar kaydedildi',
      'ctl.clearChain': '{m} sonucu silinecek. Sonraki turlarda oynanmış {list} sonuçları da silinir. Devam edilsin mi?',
      'ctl.clearOne': '{m} sonucu silinsin mi?',
      'ctl.popupBlocked': 'Açılır pencere engellendi.',
      'ctl.exportName': 'turnuva-sonuclari',
      'ctl.logJson': 'JSON indirildi',
      'ctl.logCsv': 'CSV indirildi',
      'ctl.artNothing': 'Kaydedilecek yeni görsel ayarı yok.',
      'ctl.artSaved': 'Görsel ayarları turnuva dosyasına kaydedildi',
      'ctl.artFailed': 'Görsel ayarları kaydedilemedi ({err}). Sunucu bu bilgisayarda çalışıyor olmalı.',
      'ctl.resetConfirm':
        'Turnuvayı sıfırlamak istediğinize emin misiniz?\n\nBütün sonuçlar ve oylar silinir, ilk maça dönülür. Bu işlem geri alınamaz.\n(Önce "Sonuçları dışa aktar" ile yedek almanız önerilir.)',
      'ctl.logReset': 'Turnuva sıfırlandı',
      'ctl.view.match': 'maç ekranı',
      'ctl.view.bracket': 'eleme ağacı',
      'ctl.view.champion': 'şampiyon ekranı',
      'ctl.view.qr': 'QR ekranı',
      'ctl.stageOk': 'Sahne bağlı · {view} · {m} · {sound}',
      'ctl.soundOffState': 'ses kapalı',
      'ctl.soundOnState': 'ses açık',
      'ctl.stageMissing': 'Sahne penceresi bulunamadı',
      'ctl.phone': 'Telefon: {url} · PIN {pin}',
      'ctl.phoneNoWifi': "Telefon kumandası için Wi-Fi'ye bağlanın · PIN {pin}",

      // Ortak işlemler
      'act.bye': '{name} rakipsiz, oynanmadan tur atlar.',
      'act.changeCancelled': 'Değişiklik iptal edildi.',
      'act.already': 'Bu sonuç zaten işaretli.',
      'act.changed': '{m} sonucu değişti: {name}',
      'act.marked': '{m}: {name} tura çıktı',
      'act.clearedList': 'Silinen sonuçlar: {list}',
      'act.cancelled': 'İptal edildi.',
      'act.noResult': '{m} için sonuç yok.',
      'act.cleared': '{m} sonucu silindi',
      'act.nothingToUndo': 'Geri alınacak işaretleme yok.',
      'act.undone': 'Geri alındı: {label}',
      'act.over': 'Turnuva bitti.',
      'act.first': 'İlk maçtasınız.',
      'act.enterVotes': 'Önce seyirci yüzdesi ya da jüri oylarını girin.',
      'act.tie': 'Tam beraberlik: kazananı elle seçin.',
      'act.liveOffline': 'Online oylamaya ulaşılamıyor',
      'act.live': 'Canlı oy: A {a} – B {b}',
      'act.liveJury': 'Jüri {a} – {b}',
      'act.open': '(açık)',
      'act.closed': '(kapandı)',
      'act.warnHead': '{m} sonucunu değiştiriyorsunuz.',
      'act.warnBody': 'Sonraki turlarda bu adayın maçı zaten oynandı. Şu maçların sonuçları silinecek ve yeniden oynanmaları gerekecek:',
      'act.warnFoot': 'Devam edilsin mi? (U ile geri alınabilir)',

      // Telefon kumandası
      'rem.docTitle': 'Kumanda · {title}',
      'rem.connection': 'Bağlantı',
      'rem.connecting': 'Bağlanıyor…',
      'rem.noConn': 'bağlantı yok',
      'rem.stageOff': 'sahne kapalı',
      'rem.stage': 'sahne',
      'rem.view.match': 'maç',
      'rem.view.bracket': 'ağaç',
      'rem.view.champion': 'şampiyon',
      'rem.view.qr': 'QR',
      'rem.pinWrong': 'PIN yanlış.',
      'rem.connected': 'Bağlandı',
      'rem.changeHint': 'değiştirmek için diğer adaya iki kez dokunun',
      'rem.pickHint': 'Kazananı seçmek için adaya iki kez dokunun.',
      'rem.backToMatch': 'Maça dön ▶',
      'rem.toChampion': 'Şampiyon ▶',
      'rem.tapAgain': 'Onaylamak için tekrar dokun',
      'rem.alreadyWon': 'Bu aday zaten tura çıktı.',
      'rem.rule': 'Puan = (seyirci % + jüri %) / 2. Beraberlikte jüri kazanır.',
      'rem.liveTaken': 'Canlı oylar alındı',
      'rem.votesShown': 'Oylar sahnede gösteriliyor',
      'rem.enterVotes': 'Oy sonucu gir',
      'rem.saveVotes': 'Kaydet · sahnede göster',
      'rem.pinTitle': "Kumanda PIN'i",
      'rem.pinHelp': 'Bilgisayardaki sunucu penceresinde ve kontrol panelinin üstünde yazan 4 haneli sayı.',
      'rem.connect': 'Bağlan',
      'rem.noServer': 'Sunucu bulunamadı',
      'rem.noServerHelp':
        'Telefondan kumanda için bilgisayarda <b>baslat.bat</b> (ya da node server.js) ile sunucuyu başlatın ve bu sayfayı sunucu penceresinde yazan adresten açın (ör. http://192.168.1.20:3000/kumanda.html).',

      // Veri yükleme
      'store.badFile': '{file} hatalı:\n{err}\n\nDüzeltmek için düzenleme sayfasını açın: duzenle.html',
      'store.fileProtocol':
        '{file} okunamadı. Site dosyadan (file://) açılmış olabilir; klasördeki baslat.bat dosyasını çalıştırıp (ya da node server.js) http://localhost:3000 adresini açın.',
      'store.notFound': '{file} bulunamadı.',
      'store.httpError': '{file} okunamadı (HTTP {status}).',
      'store.badJson': '{file} geçerli bir JSON değil: {err}',
      'store.noData': 'Turnuva dosyası bulunamadı.',

      // Düzenleme sayfası
      'ed.docTitle': 'Düzenle · Fast Tournament',
      'ed.heading': 'Turnuvayı düzenle',
      'ed.stage': 'Sahne',
      'ed.import': 'JSON aç',
      'ed.importTip': 'Bir tournament.json dosyasını aç',
      'ed.export': 'JSON indir',
      'ed.exportTip': 'Düzenlemeyi tournament.json olarak indir',
      'ed.reset': 'Sonuçları sıfırla',
      'ed.resetTip': 'Kaydederken bütün sonuçları ve oyları siler',
      'ed.save': 'Kaydet',
      'ed.eventName': 'Etkinlik adı',
      'ed.eventNamePh': 'ör. Yılın en iyi filmi',
      'ed.entries': 'Adaylar',
      'ed.add': '+ Aday ekle',
      'ed.bulk': 'Dosyalardan toplu ekle',
      'ed.bulkTip': 'Birden çok görsel ya da video seçin: her dosya bir aday olur',
      'ed.shuffle': 'Karıştır',
      'ed.shuffleTip': 'Sırayı rastgele karıştır (eşleşmeler sıraya göre kurulur)',
      'ed.sortTip': 'Ada göre sırala',
      'ed.orderHint':
        'Eşleşmeler bu sıraya göre kurulur: 1. ile 2., 3. ile 4. aday karşılaşır. Kartları sürükleyerek sıralayabilirsiniz. Dosyaları sayfanın üstüne sürükleyip bırakırsanız her dosya yeni bir aday olur.',
      'ed.empty': 'Henüz aday yok. <b>+ Aday ekle</b> ile başlayın ya da görselleri bu sayfaya sürükleyip bırakın.',
      'ed.pairs': 'Eşleşmeler',
      'ed.appearance': 'Sahne görünümü',
      'ed.votingUrl': 'Seyirci oylama sayfasının adresi',
      'ed.roundNames': 'Tur adları',
      'ed.roundNamesHint': '(isteğe bağlı, ilk turdan finale, virgülle)',
      'ed.roundNamesPh': 'ör. Grup, Çeyrek final, Yarı final, Final',
      'ed.eventLang': 'Etkinlik dili',
      'ed.eventLangHint': '(dil seçilmemiş ekranlar ve seyirci oylama başlıkları)',
      'ed.langAuto': 'Otomatik (tarayıcı dili)',
      'ed.dropHere': 'Dosyaları bırakın: her dosya yeni bir aday olur',
      'ed.library': 'Kütüphane',
      'ed.libTitle': 'Medya kütüphanesi',
      'ed.libFolder': '(media/ klasörü)',
      'ed.close': 'Kapat',
      'ed.dragTip': 'Sürükleyerek taşıyın',
      'ed.namePh': 'Aday adı',
      'ed.up': 'Yukarı taşı',
      'ed.down': 'Aşağı taşı',
      'ed.delete': 'Adayı sil',
      'ed.fit': 'Görseli kırpmadan göster',
      'ed.outline': 'Logoya beyaz kontur',
      'ed.outlineTip': 'Koyu renkli logolar koyu arka planda kaybolmasın',
      'ed.focus': 'Odak',
      'ed.image': 'Görsel',
      'ed.video': 'Video',
      'ed.logo': 'Logo',
      'ed.uiLogo': 'Etkinlik logosu',
      'ed.uiLogoHint': 'sahnenin sol üstünde',
      'ed.uiVs': 'VS görseli',
      'ed.uiVsHint': '"VS" yazısının yerine',
      'ed.uiQr': 'Oylama QR kodu',
      'ed.uiQrHint': 'seyirci oylaması ekranında',
      'ed.newEntry': 'Yeni aday',
      'ed.entryN': 'Aday {n}',
      'ed.pinPrompt': "Bu bilgisayar sunucunun çalıştığı bilgisayar değil. Kumanda PIN'ini girin:",
      'ed.pinNeeded': 'PIN gerekli',
      'ed.pinReload': 'PIN gerekli: sayfayı yenileyip PIN girin.',
      'ed.needServerUpload': 'Dosya yüklemek için sunucu gerekli (node server.js).',
      'ed.needServerBulk': 'Toplu ekleme için sunucu gerekli (node server.js).',
      'ed.needServer': 'Sunucu gerekli (node server.js)',
      'ed.connError': 'Bağlantı hatası',
      'ed.manualMatches':
        'Dosyada elle yazılmış eşleşmeler vardı. Düzenleme sayfası eşleşmeleri aday sırasından kurar; kaydederseniz baylar yeniden dağıtılır.',
      'ed.exampleOpen': 'Örnek turnuva açık · kaydedince data/tournament.json oluşur',
      'ed.exampleBanner':
        "Bu, depoyla gelen örnek turnuva. Adayları değiştirip Kaydet'e basın: kendi turnuvanız data/tournament.json olarak kaydedilir, örnek dosyaya dokunulmaz.",
      'ed.newTournament': 'yeni turnuva',
      'ed.readFailed': 'Turnuva dosyası okunamadı: {err}',
      'ed.noServer':
        'Sunucu bulunamadı: dosya yükleme ve doğrudan kaydetme kapalı. Düzenleyip "JSON indir" ile data/tournament.json olarak kaydedin; görselleri media/ klasörüne elle koyup adreslerini yazın. Tam özellik için: node server.js',
      'ed.deleteConfirm': '"{name}" silinsin mi?\n(Yüklenen dosyalar media/ klasöründe kalır.)',
      'ed.unsupported': '{file}: desteklenmeyen dosya',
      'ed.hasVideo': 'Videosu var: sahnede görselin üstünde oynar',
      'ed.upload': 'Yükle',
      'ed.uploadTip': 'Bilgisayardan dosya seç',
      'ed.libraryTip': 'Daha önce yüklenenlerden seç',
      'ed.url': 'Adres',
      'ed.urlTip': 'Adres yaz (https://... ya da media/dosya.jpg)',
      'ed.urlPrompt': '{label} adresi (https://... ya da media/dosya.jpg):',
      'ed.remove': 'Kaldır',
      'ed.none': 'yok',
      'ed.uploaded': '{file} yüklendi',
      'ed.needTwo': 'Turnuva için en az 2 aday gerekli.',
      'ed.sumEntries': '{n} aday',
      'ed.sumMatches': '{m} maç · {r} tur',
      'ed.sumByes': '{n} aday ilk turu bay geçer (rakipsiz, doğrudan ikinci tura)',
      'ed.themePh': 'ortak nokta (isteğe bağlı)',
      'ed.nextRound': 'sonraki tur',
      'ed.shuffled': 'Sıra karıştırıldı',
      'ed.pickMedia': 'Görsel ya da video dosyası seçin.',
      'ed.adding': '{n} aday ekleniyor…',
      'ed.added': '{n} aday eklendi',
      'ed.loading': 'Yükleniyor…',
      'ed.libEmpty': 'media/ klasöründe uygun dosya yok. Önce "Yükle" ile dosya ekleyin.',
      'ed.unnamed': '{n} adayın adı boş.',
      'ed.downloaded': 'Sunucu yok: dosya indirildi. data/tournament.json olarak kaydedin.',
      'ed.resetConfirm':
        'Adaylar ya da sıraları değişti ve devam eden turnuvanın sonuçları var.\n\nTamam: sonuçları sıfırla ve baştan başla\nİptal: sonuçları koru (artık tutmayan sonuçlar kendiliğinden düşer)',
      'ed.savedReset': 'Kaydedildi, turnuva sıfırlandı. Açık sahne ve panel yenilendi.',
      'ed.saved': 'Kaydedildi. Açık sahne ve panel yenilendi.',
      'ed.saveFailed': 'Kaydedilemedi: {err}',
      'ed.noItems': '"items" dizisi yok',
      'ed.unsaved': '{file} (kaydedilmedi)',
      'ed.imported': '{file} açıldı. Kaydet ile turnuva olarak kaydedin.',
      'ed.importFailed': '{file} açılamadı: {err}',
    },

    en: {
      'lang.name': 'English',
      'common.champion': 'Champion',
      'common.audPct': 'Audience %',
      'common.juryVotes': 'Jury votes',
      'common.pct': '{v}%',
      'common.notReady': '{m}: the opponents are not known yet.',
      'common.tieJury': ' (tie, jury decides)',
      'common.noWinner': 'No clear winner',
      'common.noLive': 'No live votes for this match.',
      'common.storeError': 'Could not save the state (browser storage may be full).',
      'common.fetchLive': 'Fetch live votes',
      'common.confirmWinner': 'Confirm winner',
      'common.soundOn': 'Sound on',
      'common.soundOff': 'Sound off',
      'key.space': 'Space',

      'stage.docTitle': 'Stage · {title}',
      'stage.advance': 'Advances',
      'stage.qrKicker': 'Audience vote',
      'stage.qrTitle': 'Scan with your phone,<br />cast your vote',
      'stage.qrStep1': 'Point your camera at the QR code',
      'stage.qrStep2': 'Keep the page open',
      'stage.qrStep3': 'Tap your favourite in every match',
      'stage.qrAlt': 'QR code of the voting page',
      'stage.votesN': '{n} votes',
      'stage.voteOffline': 'Voting offline',
      'stage.nowVoting': 'Now voting ({m}): ',
      'stage.voteResult': 'Vote result',
      'stage.voteTitle': 'Vote result · {m}',
      'stage.voteHint':
        '<kbd>Enter</kbd> save and show bars · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> save and confirm winner · <kbd>Esc</kbd> close · <kbd>L</kbd> fetch live votes',
      'stage.shortcuts': 'Shortcuts',
      'stage.audPct': 'Audience {v}%',
      'stage.juryN': 'Jury {n} votes',
      'stage.noFinal': 'The final has not been played yet.',
      'stage.backToMatch': 'Go back to the match screen first (B or Space).',
      'stage.playedLater': 'Already played in a later round ({list}). Make this change in the control panel (C).',
      'stage.playedLaterShort': 'Already played in a later round. Make this change in the control panel (C).',
      'stage.soundOff': 'Sound off',
      'stage.soundOn': 'Sound on',
      'stage.noFullscreen': 'Could not enter full screen.',
      'stage.popupBlocked': 'Pop-up blocked. Open the control panel at control.html.',
      'stage.voteNeedsMatch': 'Go back to the match screen to enter votes.',
      'stage.enterVotes': 'Enter the audience percentage and/or jury votes.',
      'help.markA': 'Mark A as the winner',
      'help.markB': 'Mark B as the winner',
      'help.next': 'Next match',
      'help.prev': 'Previous match',
      'help.undo': 'Undo the last result',
      'help.bracket': 'Show/hide the bracket',
      'help.qr': 'Show/hide the voting QR screen',
      'help.votes': 'Enter vote results',
      'help.mute': 'Video sound on/off',
      'help.fullscreen': 'Full screen',
      'help.control': 'Open the control panel in a new window',
      'help.lang': 'Switch language (Türkçe / English)',
      'help.help': 'Show/hide this help',
      'bk.title': 'Bracket',
      'bk.next': 'Up next: {m} · {round} ({done}/{total} played)',
      'bk.partial': 'Bracket shown from the {round}',

      'ctl.title': 'Control panel',
      'ctl.docTitle': 'Control panel · {title}',
      'ctl.searching': 'Looking for the stage…',
      'ctl.openStage': 'Open stage',
      'ctl.openStageTip': 'Open the stage window',
      'ctl.edit': 'Edit',
      'ctl.editTip': 'Edit entries, images and videos',
      'ctl.prev': '◀ Previous',
      'ctl.next': 'Next ▶',
      'ctl.nextTip': 'Space / Enter',
      'ctl.stageScreen': 'Stage screen',
      'ctl.vMatch': 'Match',
      'ctl.vBracket': 'Bracket',
      'ctl.vQr': 'Voting QR',
      'ctl.undo': '↶ Undo',
      'ctl.sound': 'Sound',
      'ctl.exportJson': 'Export results · JSON',
      'ctl.saveArt': 'Save image settings',
      'ctl.saveArtTip': 'Writes the framing adjustments made in the panel to the tournament file',
      'ctl.reset': 'Reset tournament',
      'ctl.matches': 'Matches',
      'ctl.selected': 'Selected match',
      'ctl.showOnStage': 'Show on stage',
      'ctl.entryA': 'Entry A',
      'ctl.entryB': 'Entry B',
      'ctl.aWon': 'A wins',
      'ctl.bWon': 'B wins',
      'ctl.stageImage': 'Stage image',
      'ctl.artReset': 'Reset',
      'ctl.artX': 'Horizontal',
      'ctl.artY': 'Vertical',
      'ctl.artZoom': 'Zoom',
      'ctl.fetchLiveTip': 'Fills the fields with the live results of the online vote',
      'ctl.saveVotes': 'Save votes · show on stage',
      'ctl.clearResult': 'Clear result',
      'ctl.keysTitle': 'Keyboard shortcuts (also work while this panel is focused)',
      'ctl.keysHtml':
        '<kbd>←</kbd>/<kbd>→</kbd> A/B wins the match on stage · <kbd>Space</kbd>/<kbd>Enter</kbd> next match · <kbd>Backspace</kbd> previous match · <kbd>U</kbd> undo · <kbd>B</kbd> bracket · <kbd>V</kbd> enter votes · <kbd>M</kbd> sound · <kbd>L</kbd> language',
      'ctl.rules': 'Rules: score = (audience % + jury %) / 2. The jury should have an odd number of members (3 or 5). On a tie the jury decides.',
      'ctl.log': 'Recent actions',
      'ctl.matchRange': 'Match {from}{to}',
      'ctl.byesN': '{n} byes',
      'ctl.championIs': 'Champion: {name}',
      'ctl.played': '{done}/{total} matches played',
      'ctl.tagLive': 'ON STAGE',
      'ctl.tagNext': 'NEXT',
      'ctl.tagBye': 'bye',
      'ctl.tagWaiting': 'waiting',
      'ctl.byeTip': 'No opponent: advances to the next round without playing',
      'ctl.rowTip': 'Click: edit · Double-click: show on stage',
      'ctl.noOpponent': 'no opponent',
      'ctl.onStage': 'on stage',
      'ctl.noImage': 'No image',
      'ctl.logShown': '{m} shown on stage',
      'ctl.logArtReset': '{name}: image settings reset',
      'ctl.calcHint': 'Enter the audience percentage and jury votes; the winner is calculated 50% / 50%.',
      'ctl.calcAud': 'Audience {a} / {b}',
      'ctl.calcJury': 'Jury {a} / {b}',
      'ctl.calcScore': 'Score A {a} – B {b}. Winner:',
      'ctl.statusDone': 'Result: {name} advances.',
      'ctl.statusPending': 'The opponents are not known yet.',
      'ctl.statusNext': 'The winner goes to {m} ({round}).',
      'ctl.statusPlayed': 'Already played in later rounds: {list}. Changing this result clears them.',
      'ctl.logLive': '{m}: live votes fetched',
      'ctl.enterVotesFirst': 'Enter the votes first.',
      'ctl.logVotes': '{m}: votes saved',
      'ctl.clearChain': 'The result of {m} will be cleared, together with the later results of {list}. Continue?',
      'ctl.clearOne': 'Clear the result of {m}?',
      'ctl.popupBlocked': 'Pop-up blocked.',
      'ctl.exportName': 'tournament-results',
      'ctl.logJson': 'JSON downloaded',
      'ctl.logCsv': 'CSV downloaded',
      'ctl.artNothing': 'No new image settings to save.',
      'ctl.artSaved': 'Image settings saved to the tournament file',
      'ctl.artFailed': 'Could not save image settings ({err}). The server must be running on this computer.',
      'ctl.resetConfirm':
        'Are you sure you want to reset the tournament?\n\nAll results and votes will be deleted and you will return to the first match. This cannot be undone.\n(Exporting the results first is recommended.)',
      'ctl.logReset': 'Tournament reset',
      'ctl.view.match': 'match screen',
      'ctl.view.bracket': 'bracket',
      'ctl.view.champion': 'champion screen',
      'ctl.view.qr': 'QR screen',
      'ctl.stageOk': 'Stage connected · {view} · {m} · {sound}',
      'ctl.soundOffState': 'sound off',
      'ctl.soundOnState': 'sound on',
      'ctl.stageMissing': 'Stage window not found',
      'ctl.phone': 'Phone: {url} · PIN {pin}',
      'ctl.phoneNoWifi': 'Connect to Wi-Fi to use the phone remote · PIN {pin}',

      'act.bye': '{name} has no opponent and advances without playing.',
      'act.changeCancelled': 'Change cancelled.',
      'act.already': 'This result is already set.',
      'act.changed': '{m} result changed: {name}',
      'act.marked': '{m}: {name} advances',
      'act.clearedList': 'Cleared results: {list}',
      'act.cancelled': 'Cancelled.',
      'act.noResult': '{m} has no result.',
      'act.cleared': '{m} result cleared',
      'act.nothingToUndo': 'Nothing to undo.',
      'act.undone': 'Undone: {label}',
      'act.over': 'The tournament is over.',
      'act.first': 'This is the first match.',
      'act.enterVotes': 'Enter the audience percentage or jury votes first.',
      'act.tie': 'Exact tie: pick the winner manually.',
      'act.liveOffline': 'Cannot reach the online vote',
      'act.live': 'Live votes: A {a} – B {b}',
      'act.liveJury': 'Jury {a} – {b}',
      'act.open': '(open)',
      'act.closed': '(closed)',
      'act.warnHead': 'You are changing the result of {m}.',
      'act.warnBody': "This entry's next match has already been played. The results of these matches will be cleared and they will have to be played again:",
      'act.warnFoot': 'Continue? (U undoes it)',

      'rem.docTitle': 'Remote · {title}',
      'rem.connection': 'Connection',
      'rem.connecting': 'Connecting…',
      'rem.noConn': 'no connection',
      'rem.stageOff': 'stage closed',
      'rem.stage': 'stage',
      'rem.view.match': 'match',
      'rem.view.bracket': 'bracket',
      'rem.view.champion': 'champion',
      'rem.view.qr': 'QR',
      'rem.pinWrong': 'Wrong PIN.',
      'rem.connected': 'Connected',
      'rem.changeHint': 'double-tap the other entry to change',
      'rem.pickHint': 'Double-tap an entry to pick the winner.',
      'rem.backToMatch': 'Back to match ▶',
      'rem.toChampion': 'Champion ▶',
      'rem.tapAgain': 'Tap again to confirm',
      'rem.alreadyWon': 'This entry has already advanced.',
      'rem.rule': 'Score = (audience % + jury %) / 2. On a tie the jury decides.',
      'rem.liveTaken': 'Live votes fetched',
      'rem.votesShown': 'Votes shown on stage',
      'rem.enterVotes': 'Enter vote result',
      'rem.saveVotes': 'Save · show on stage',
      'rem.pinTitle': 'Remote PIN',
      'rem.pinHelp': 'The 4-digit number shown in the server window and at the top of the control panel.',
      'rem.connect': 'Connect',
      'rem.noServer': 'Server not found',
      'rem.noServerHelp':
        'To use the phone remote, start the server on the computer with <b>baslat.bat</b> (or node server.js) and open this page from the address shown in the server window (e.g. http://192.168.1.20:3000/kumanda.html).',

      'store.badFile': '{file} is invalid:\n{err}\n\nOpen the editor to fix it: duzenle.html',
      'store.fileProtocol':
        'Could not read {file}. The site may have been opened as a file (file://); run baslat.bat (or node server.js) in the project folder and open http://localhost:3000.',
      'store.notFound': '{file} not found.',
      'store.httpError': 'Could not read {file} (HTTP {status}).',
      'store.badJson': '{file} is not valid JSON: {err}',
      'store.noData': 'Tournament file not found.',

      'ed.docTitle': 'Edit · Fast Tournament',
      'ed.heading': 'Edit tournament',
      'ed.stage': 'Stage',
      'ed.import': 'Open JSON',
      'ed.importTip': 'Open a tournament.json file',
      'ed.export': 'Download JSON',
      'ed.exportTip': 'Download as tournament.json',
      'ed.reset': 'Reset results',
      'ed.resetTip': 'Deletes all results and votes when saving',
      'ed.save': 'Save',
      'ed.eventName': 'Event name',
      'ed.eventNamePh': 'e.g. Best movie of the year',
      'ed.entries': 'Entries',
      'ed.add': '+ Add entry',
      'ed.bulk': 'Add from files',
      'ed.bulkTip': 'Pick several images or videos: each file becomes an entry',
      'ed.shuffle': 'Shuffle',
      'ed.shuffleTip': 'Shuffle the order (pairings follow the order)',
      'ed.sortTip': 'Sort by name',
      'ed.orderHint':
        'Pairings follow this order: entry 1 plays entry 2, entry 3 plays entry 4. Drag cards to reorder them. Drop files anywhere on the page and each file becomes a new entry.',
      'ed.empty': 'No entries yet. Start with <b>+ Add entry</b> or drag & drop images onto this page.',
      'ed.pairs': 'Pairings',
      'ed.appearance': 'Stage appearance',
      'ed.votingUrl': 'Audience voting page address',
      'ed.roundNames': 'Round names',
      'ed.roundNamesHint': '(optional, first round to final, comma separated)',
      'ed.roundNamesPh': 'e.g. Groups, Quarter-final, Semi-final, Final',
      'ed.eventLang': 'Event language',
      'ed.eventLangHint': '(screens with no language chosen, and audience poll titles)',
      'ed.langAuto': 'Automatic (browser language)',
      'ed.dropHere': 'Drop files: each file becomes a new entry',
      'ed.library': 'Library',
      'ed.libTitle': 'Media library',
      'ed.libFolder': '(media/ folder)',
      'ed.close': 'Close',
      'ed.dragTip': 'Drag to move',
      'ed.namePh': 'Entry name',
      'ed.up': 'Move up',
      'ed.down': 'Move down',
      'ed.delete': 'Delete entry',
      'ed.fit': 'Show image uncropped',
      'ed.outline': 'White logo outline',
      'ed.outlineTip': 'Keeps dark logos visible on dark backgrounds',
      'ed.focus': 'Focus',
      'ed.image': 'Image',
      'ed.video': 'Video',
      'ed.logo': 'Logo',
      'ed.uiLogo': 'Event logo',
      'ed.uiLogoHint': 'top left of the stage',
      'ed.uiVs': 'VS image',
      'ed.uiVsHint': 'replaces the "VS" text',
      'ed.uiQr': 'Voting QR code',
      'ed.uiQrHint': 'on the audience voting screen',
      'ed.newEntry': 'New entry',
      'ed.entryN': 'Entry {n}',
      'ed.pinPrompt': 'This is not the computer running the server. Enter the remote PIN:',
      'ed.pinNeeded': 'PIN required',
      'ed.pinReload': 'PIN required: reload the page and enter the PIN.',
      'ed.needServerUpload': 'Uploading files requires the server (node server.js).',
      'ed.needServerBulk': 'Adding from files requires the server (node server.js).',
      'ed.needServer': 'Requires the server (node server.js)',
      'ed.connError': 'Connection error',
      'ed.manualMatches':
        'The file contained hand-written pairings. The editor builds pairings from the entry order; saving will redistribute the byes.',
      'ed.exampleOpen': 'Example tournament · saving creates data/tournament.json',
      'ed.exampleBanner':
        'This is the example tournament that ships with the project. Change the entries and press Save: your tournament is saved as data/tournament.json and the example file is left untouched.',
      'ed.newTournament': 'new tournament',
      'ed.readFailed': 'Could not read the tournament file: {err}',
      'ed.noServer':
        'Server not found: uploads and direct saving are disabled. Edit, then use "Download JSON" and save it as data/tournament.json; put images in the media/ folder yourself and type their paths. For full features run: node server.js',
      'ed.deleteConfirm': 'Delete "{name}"?\n(Uploaded files stay in the media/ folder.)',
      'ed.unsupported': '{file}: unsupported file',
      'ed.hasVideo': 'Has a video: plays over the image on stage',
      'ed.upload': 'Upload',
      'ed.uploadTip': 'Choose a file from your computer',
      'ed.libraryTip': 'Pick a previously uploaded file',
      'ed.url': 'URL',
      'ed.urlTip': 'Type an address (https://... or media/file.jpg)',
      'ed.urlPrompt': '{label} address (https://... or media/file.jpg):',
      'ed.remove': 'Remove',
      'ed.none': 'none',
      'ed.uploaded': '{file} uploaded',
      'ed.needTwo': 'A tournament needs at least 2 entries.',
      'ed.sumEntries': '{n} entries',
      'ed.sumMatches': '{m} matches · {r} rounds',
      'ed.sumByes': '{n} entries get a first-round bye (no opponent, straight to round two)',
      'ed.themePh': 'subtitle (optional)',
      'ed.nextRound': 'next round',
      'ed.shuffled': 'Order shuffled',
      'ed.pickMedia': 'Choose image or video files.',
      'ed.adding': 'Adding {n} entries…',
      'ed.added': '{n} entries added',
      'ed.loading': 'Loading…',
      'ed.libEmpty': 'No suitable files in the media/ folder. Add some with "Upload" first.',
      'ed.unnamed': '{n} entries have no name.',
      'ed.downloaded': 'No server: the file was downloaded. Save it as data/tournament.json.',
      'ed.resetConfirm':
        'The entries or their order changed and the current tournament has results.\n\nOK: reset the results and start over\nCancel: keep the results (results that no longer apply are dropped automatically)',
      'ed.savedReset': 'Saved and tournament reset. Open stage and panel pages reloaded.',
      'ed.saved': 'Saved. Open stage and panel pages reloaded.',
      'ed.saveFailed': 'Could not save: {err}',
      'ed.noItems': 'no "items" array',
      'ed.unsaved': '{file} (not saved)',
      'ed.imported': '{file} opened. Press Save to use it as the tournament.',
      'ed.importFailed': 'Could not open {file}: {err}',
    },
  };

  const LANGS = Object.keys(DICT);
  const browserLang = () => ((navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en');
  const stored = () => {
    try {
      const v = localStorage.getItem(KEY);
      return DICT[v] ? v : null;
    } catch {
      return null;
    }
  };

  let lang = stored() || browserLang();

  function t(key, params) {
    let s = DICT[lang][key];
    if (s === undefined) s = DICT.tr[key];
    if (s === undefined) return key;
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined && params[k] !== null ? params[k] : m));
    return s;
  }

  function apply(root = document) {
    const each = (sel, fn) => root.querySelectorAll(sel).forEach(fn);
    each('[data-i18n]', (el) => (el.textContent = t(el.dataset.i18n)));
    each('[data-i18n-html]', (el) => (el.innerHTML = t(el.dataset.i18nHtml)));
    each('[data-i18n-title]', (el) => (el.title = t(el.dataset.i18nTitle)));
    each('[data-i18n-placeholder]', (el) => (el.placeholder = t(el.dataset.i18nPlaceholder)));
    each('[data-i18n-aria]', (el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
    each('[data-i18n-alt]', (el) => (el.alt = t(el.dataset.i18nAlt)));
  }

  function setLangInternal(l) {
    lang = DICT[l] ? l : 'tr';
    document.documentElement.lang = lang;
    if (window.Bracket && Bracket.setLang) Bracket.setLang(lang);
  }

  const I18n = {
    t,
    apply,
    LANGS,
    get lang() {
      return lang;
    },
    /** Sayı biçimi için yerel ayar */
    get locale() {
      return lang === 'tr' ? 'tr-TR' : 'en-US';
    },
    /** Ondalık ayırıcı */
    get decimal() {
      return lang === 'tr' ? ',' : '.';
    },

    /** Sayfa açılışında: kullanıcı seçimi yoksa turnuva dosyasındaki dil, o da yoksa tarayıcı dili. */
    init(fallback) {
      setLangInternal(stored() || (DICT[fallback] ? fallback : browserLang()));
      apply();
    },

    /** Dili değiştir: bu tarayıcıda saklanır; aynı bilgisayardaki açık sayfalar da yenilenir. */
    set(l) {
      if (!DICT[l] || l === lang) return;
      try {
        localStorage.setItem(KEY, l);
      } catch {
        /* yok say */
      }
      location.reload();
    },

    toggle() {
      I18n.set(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]);
    },

    /** TR | EN düğmeleri */
    switcher(el) {
      if (!el) return;
      el.replaceChildren(
        ...LANGS.map((l) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = l.toUpperCase();
          b.title = DICT[l]['lang.name'];
          b.classList.toggle('on', l === lang);
          b.setAttribute('aria-pressed', String(l === lang));
          b.addEventListener('click', () => I18n.set(l));
          return b;
        })
      );
    },
  };

  setLangInternal(lang);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => apply());
  else apply();

  // Aynı bilgisayarda başka bir sayfada dil değişince bu sayfayı da yenile (ör. panelde seçilince sahne)
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && DICT[e.newValue] && e.newValue !== lang) location.reload();
  });

  window.I18n = I18n;
})();
