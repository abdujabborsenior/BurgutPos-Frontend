import type { Dict } from '../t';

/** Work without the internet: the banner, the computers, what two of them did differently. */
export default {
  // ── the banner ──
  'Нет интернета — работа продолжается': 'Internet yoʻq — ish davom etmoqda',
  'Компьютеры ресторана работают вместе. Всё само уйдёт на сервер.':
    'Restoran kompyuterlari birga ishlayapti. Hammasi serverga oʻzi yuboriladi.',
  'Всё сохраняется на этом компьютере. Ещё не отправлено: {count}.':
    'Hammasi shu kompyuterda saqlanmoqda. Hali yuborilmagan: {count}.',
  'Всё сохраняется на этом компьютере и само уйдёт на сервер.':
    'Hammasi shu kompyuterda saqlanadi va serverga oʻzi yuboriladi.',
  'Интернет появился': 'Internet paydo boʻldi',
  'Сделанное без интернета отправляется на сервер…':
    'Internetsiz qilingan ishlar serverga yuborilmoqda…',
  'Часть данных не отправлена: {count}': 'Maʼlumotlarning bir qismi yuborilmadi: {count}',
  'Они сохранены на этом компьютере. Обратитесь к разработчику и не удаляйте программу.':
    'Ular shu kompyuterda saqlangan. Dasturchiga murojaat qiling va dasturni oʻchirmang.',
  'Обновите программу BurgutPOS на этом компьютере':
    'Shu kompyuterdagi BurgutPOS dasturini yangilang',
  'Пока она не обновлена, без интернета работать не получится.':
    'U yangilanmaguncha internetsiz ishlab boʻlmaydi.',
  'Часы компьютера показывают неверное время': 'Kompyuter soati notoʻgʻri vaqtni koʻrsatmoqda',
  'Разница — {count} мин. Исправьте время, иначе заказы без интернета запишутся с ошибкой.':
    'Farq — {count} daqiqa. Vaqtni toʻgʻrilang, aks holda internetsiz buyurtmalar xato vaqt bilan yoziladi.',
  'Чтобы работать и без интернета': 'Internetsiz ham ishlash uchun',
  'Пусть владелец один раз войдёт на этом компьютере под своим логином — дальше всё само.':
    'Egasi shu kompyuterda oʻz logini bilan bir marta kirsin — qolgani oʻzi boʻladi.',

  // ── what only the server knows ──
  'Откроется, когда появится интернет': 'Internet paydo boʻlgach ochiladi',
  'Этот список хранится на сервере.': 'Bu roʻyxat serverda saqlanadi.',

  // ── computers ──
  Компьютеры: 'Kompyuterlar',
  Компьютер: 'Kompyuter',
  'Компьютер {letter}': '{letter} kompyuteri',
  'Программы BurgutPOS на компьютерах ресторана: они работают и без интернета.':
    'Restoran kompyuterlaridagi BurgutPOS dasturlari: ular internetsiz ham ishlaydi.',
  'На связи': 'Aloqada',
  'Не на связи': 'Aloqada emas',
  Отсоединён: 'Uzilgan',
  Буква: 'Harf',
  'Заказы без интернета: {example}': 'Internetsiz buyurtmalar: {example}',
  Связь: 'Aloqa',
  'Последняя связь': 'Oxirgi aloqa',
  'Работал без интернета': 'Internetsiz ishlagan',
  Программа: 'Dastur',
  Переименовать: 'Nomini oʻzgartirish',
  Отключить: 'Uzish',
  'Компьютер отключён': 'Kompyuter uzildi',
  'Отключить компьютер «{name}» ({letter})?': '«{name}» ({letter}) kompyuteri uzilsinmi?',
  'Он больше не сможет работать без интернета и получать копию данных. Сделайте это, если компьютер продан или потерян. Чтобы подключить его снова, достаточно войти на нём под владельцем.':
    'U endi internetsiz ishlay olmaydi va maʼlumotlar nusxasini olmaydi. Kompyuter sotilgan yoki yoʻqolgan boʻlsa, shunday qiling. Qayta ulash uchun unda egasi sifatida kirish kifoya.',
  'Компьютеров пока нет': 'Hozircha kompyuterlar yoʻq',
  'Установите программу BurgutPOS на компьютер и войдите в ней один раз под владельцем — она появится здесь сама.':
    'BurgutPOS dasturini kompyuterga oʻrnating va unda bir marta egasi sifatida kiring — u shu yerda oʻzi paydo boʻladi.',
  'Например: Касса у входа': 'Masalan: Kirish oldidagi kassa',

  // ── what was done differently ──
  Расхождения: 'Farqlar',
  'Расхождения: {count}': 'Farqlar: {count}',
  'Что было сделано по-разному на двух компьютерах, пока не было интернета. Данные сохранены — нужно только проверить.':
    'Internet yoʻqligida ikki kompyuterda har xil qilingan ishlar. Maʼlumotlar saqlangan — faqat tekshirish kerak.',
  Проверить: 'Tekshirish',
  Проверенные: 'Tekshirilganlar',
  Проверено: 'Tekshirildi',
  'Проверено: {name}, {time}': 'Tekshirdi: {name}, {time}',
  'Отмечено как проверенное': 'Tekshirilgan deb belgilandi',
  'Расхождений нет': 'Farqlar yoʻq',
  'Проверенных расхождений нет': 'Tekshirilgan farqlar yoʻq',
  'Данные всех компьютеров сошлись.': 'Barcha kompyuterlarning maʼlumotlari mos keldi.',
  'За этим столом есть ещё заказ: #{number}, {amount} сум':
    'Bu stolda yana bir buyurtma bor: #{number}, {amount} soʻm',
  'За этим столом есть ещё заказ: #{number}': 'Bu stolda yana bir buyurtma bor: #{number}',
  'Все позиции заказа #{number} перейдут в заказ #{target} за этим же столом.':
    '#{number} buyurtmaning barcha taomlari shu stoldagi #{target} buyurtmaga oʻtadi.',
  'Все позиции заказа #{number} перейдут в заказ #{target} ({amount} сум) за этим же столом.':
    '#{number} buyurtmaning barcha taomlari shu stoldagi #{target} buyurtmaga ({amount} soʻm) oʻtadi.',
  'Заказ {index} из {count} за столом': 'Stoldagi {count} ta buyurtmadan {index}-si',
} satisfies Dict;
