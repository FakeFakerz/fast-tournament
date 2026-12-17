// Seyirci oylama sayfasının ayarları / Audience voting page settings.
//
// TR: Bu dosyayı config.js adıyla kopyalayıp kendi Supabase bilgilerinizi yazın.
//     "publishable" anahtar tarayıcıda kullanılmak üzere herkese açık anahtardır; paylaşılabilir.
//     GİZLİ anahtarı (secret) buraya YAZMAYIN: o yalnızca sahne bilgisayarındaki data/.oylama.json dosyasında durur.
// EN: Copy this file to config.js and fill in your Supabase details.
//     The "publishable" key is meant to be public and used in browsers.
//     NEVER put the secret key here: it lives only in data/.oylama.json on the stage computer.
window.FAST_TOURNAMENT_VOTING = {
  title: 'Fast Tournament', // sayfanın üstünde görünen etkinlik adı / event name shown at the top
  lang: '', // 'tr' ya da 'en'; boş bırakılırsa telefonun dili / 'tr' or 'en'; empty = phone language
  supabaseUrl: 'https://utlkoslkoopuktnpylwp.supabase.co', // https://<project-id>.supabase.co
  supabaseKey: 'sb_publishable_ZBW5xcjR-2qUONIfZnf7Ag_aImzv4O6', // publishable key (Project Settings → API)
};
