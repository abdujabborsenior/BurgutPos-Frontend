import type { Dict } from '../t';

/** Russian → Uzbek (Latin). Cyrillic is derived from it (../translit.ts). */
export default {
  // Залы
  'Залы группируют столы на экране кассы.': 'Zallar kassa ekranida stollarni guruhlaydi.',
  'Укажите название зала': 'Zal nomini kiriting',
  'Зал сохранён': 'Zal saqlandi',
  'Зал создан': 'Zal yaratildi',
  'Редактирование зала': 'Zalni tahrirlash',
  'Новый зал': 'Yangi zal',
  'Например: Основной зал': 'Masalan: Asosiy zal',
  'Процент обслуживания': 'Xizmat haqi foizi',
  'Процент этого зала к сумме заказа. Пусто — как в настройках заведения.':
    'Ushbu zalda buyurtma summasiga qoʻshiladigan foiz. Boʻsh — muassasa sozlamalaridagidek.',
  'Чем меньше число, тем раньше зал в списках и на экране столов. Пусто — в конец.':
    'Son qancha kichik boʻlsa, zal roʻyxatlarda va stollar ekranida shuncha oldinda turadi. Boʻsh — oxiriga.',
  'Зал удалён — он в архиве, история заказов сохранена':
    'Zal oʻchirildi — u arxivda, buyurtmalar tarixi saqlandi',
  'Зал восстановлен': 'Zal tiklandi',
  'Зал удалён': 'Zal oʻchirildi',
  'Удалить зал «{name}»?': '«{name}» zali oʻchirilsinmi?',
  'Зал и его столы ({count}) скроются с экрана столов и перейдут в архив. История заказов сохранится, зал можно восстановить.':
    'Zal va uning stollari ({count}) stollar ekranidan yashiriladi va arxivga oʻtadi. Buyurtmalar tarixi saqlanadi, zalni tiklash mumkin.',
  'Зал скроется с экрана столов и перейдёт в архив. Его можно восстановить в любой момент.':
    'Zal stollar ekranidan yashiriladi va arxivga oʻtadi. Uni istalgan vaqtda tiklash mumkin.',
  'Удалить зал «{name}» навсегда?': '«{name}» zali butunlay oʻchirilsinmi?',
  'Удалить можно только зал без столов, в том числе архивных. Действие необратимо.':
    'Faqat stollari (jumladan, arxivdagilari ham) yoʻq zalni oʻchirish mumkin. Bu amalni ortga qaytarib boʻlmaydi.',
  'Как в настройках заведения': 'Muassasa sozlamalaridagidek',
  'по умолчанию': 'standart',
  'Открытых заказов': 'Ochiq buyurtmalar',
  'Залов пока нет': 'Hozircha zallar yoʻq',
  'Создайте зал, а затем добавьте в него столы.': 'Zal yarating, soʻng unga stollar qoʻshing.',
  'В архиве нет залов': 'Arxivda zallar yoʻq',
  'Активных залов нет': 'Faol zallar yoʻq',

  // Столы
  'Выберите зал': 'Zalni tanlang',
  'Укажите название стола': 'Stol nomini kiriting',
  'Не меньше 1': 'Kamida 1',
  '{name} (в архиве)': '{name} (arxivda)',
  'Стол сохранён': 'Stol saqlandi',
  'Стол создан': 'Stol yaratildi',
  'Редактирование стола': 'Stolni tahrirlash',
  'Новый стол': 'Yangi stol',
  'Стол появится на экране столов в выбранном зале.':
    'Stol tanlangan zaldagi stollar ekranida paydo boʻladi.',
  'Сначала создайте зал в разделе «Залы»': 'Avval «Zallar» boʻlimida zal yarating',
  'Например: Стол 12 или ДИВАН 3': 'Masalan: Stol 12 yoki DIVAN 3',
  Мест: 'Oʻrinlar',
  Необязательно: 'Ixtiyoriy',
  'Пусто — в конец зала': 'Boʻsh — zal oxiriga',
  'Стол удалён — он в архиве, история заказов сохранена':
    'Stol oʻchirildi — u arxivda, buyurtmalar tarixi saqlandi',
  'Стол восстановлен': 'Stol tiklandi',
  'Стол удалён': 'Stol oʻchirildi',
  'Удалить стол «{name}»?': '«{name}» stoli oʻchirilsinmi?',
  'Стол скроется с экрана столов и перейдёт в архив. История заказов сохранится, стол можно восстановить в любой момент.':
    'Stol stollar ekranidan yashiriladi va arxivga oʻtadi. Buyurtmalar tarixi saqlanadi, stolni istalgan vaqtda tiklash mumkin.',
  'Удалить стол «{name}» навсегда?': '«{name}» stoli butunlay oʻchirilsinmi?',
  'Удалить можно только стол без истории заказов — такой стол можно лишь архивировать. Действие необратимо.':
    'Faqat buyurtmalar tarixi yoʻq stolni oʻchirish mumkin — tarixi bor stolni faqat arxivlash mumkin. Bu amalni ortga qaytarib boʻlmaydi.',
  'зал в архиве': 'zal arxivda',
  'Создать несколько': 'Bir nechtasini yaratish',
  'Добавить стол': 'Stol qoʻshish',
  'Все залы': 'Barcha zallar',
  'Столов пока нет': 'Hozircha stollar yoʻq',
  'Добавьте столы по одному или создайте сразу несколько с общим префиксом.':
    'Stollarni bittadan qoʻshing yoki umumiy prefiks bilan bir yoʻla bir nechtasini yarating.',

  // Создать несколько столов
  'Не больше 9999': 'Koʻpi bilan 9999',
  'Укажите номер': 'Raqamni kiriting',
  'Укажите префикс': 'Prefiksni kiriting',
  'Не более 50 символов': 'Koʻpi bilan 50 ta belgi',
  'Не меньше начального номера': 'Boshlangʻich raqamdan kichik boʻlmasin',
  'За один раз — не более {max} столов': 'Bir martada — koʻpi bilan {max} ta stol',
  'Укажите префикс и диапазон номеров — здесь появится список столов.':
    'Prefiks va raqamlar oraligʻini kiriting — bu yerda stollar roʻyxati paydo boʻladi.',
  'Начальный номер больше конечного': 'Boshlangʻich raqam oxirgisidan katta',
  'Слишком много столов: {count}. За один раз — не более {max}':
    'Stollar juda koʻp: {count}. Bir martada — koʻpi bilan {max} ta',
  'Столы, которые уже есть в зале, будут пропущены.':
    'Zalda allaqachon bor stollar oʻtkazib yuboriladi.',
  'Новых столов нет: все {count} уже существуют':
    'Yangi stollar yoʻq: barcha {count} allaqachon mavjud',
  'Создано {created}, пропущено {skipped} (уже существуют)':
    'Yaratildi: {created}, oʻtkazib yuborildi: {skipped} (allaqachon mavjud)',
  'Создано {count}': '{count} yaratildi',
  'Будет создан': 'Yaratiladi',
  'Создать несколько столов': 'Bir nechta stol yaratish',
  'Столы получат названия из префикса и номера: «Стол 1», «Стол 2» и так далее.':
    'Stollar nomi prefiks va raqamdan tuziladi: «Stol 1», «Stol 2» va hokazo.',
  'Создать столы': 'Stollarni yaratish',
  'Префикс названия': 'Nom prefiksi',
  'Например: ДИВАН': 'Masalan: DIVAN',
  'Первый номер': 'Birinchi raqam',
  'Последний номер': 'Oxirgi raqam',
  'Мест за каждым столом': 'Har bir stoldagi oʻrinlar',

  // Смена: открытие, закрытие, история
  'Смена №{id} открыта': 'Smena №{id} ochildi',
  'Открытие смены': 'Smenani ochish',
  'Укажите сумму наличных в кассе на начало смены.':
    'Smena boshida kassadagi naqd pul summasini kiriting.',
  'Наличные в кассе': 'Kassadagi naqd pul',
  'Сумма не может быть отрицательной': 'Summa manfiy boʻlishi mumkin emas',
  'Укажите сумму наличных в кассе': 'Kassadagi naqd pul summasini kiriting',
  'Смена №{id} закрыта': 'Smena №{id} yopildi',
  Отчёт: 'Hisobot',
  'Закрытие смены №{id}': 'Smenani yopish: №{id}',
  'Пересчитайте наличные в кассе и укажите фактическую сумму.':
    'Kassadagi naqd pulni qayta sanang va haqiqiy summani kiriting.',
  'Закрыть смену': 'Smenani yopish',
  'Есть незакрытые заказы: {count} на {sum}': 'Yopilmagan buyurtmalar bor: {count}, jami {sum}',
  'Закройте или отмените их — до этого смену закрыть нельзя.':
    'Ularni yoping yoki bekor qiling — shungacha smenani yopib boʻlmaydi.',
  'Начало + наличные оплаты ± операции': 'Boshlangʻich summa + naqd toʻlovlar ± amallar',
  '{amount} сум': '{amount} soʻm',
  'Появится после ввода суммы': 'Summa kiritilgach koʻrinadi',
  'Фактически в кассе': 'Kassada haqiqatda',
  'Пересчитанная сумма': 'Qayta sanalgan summa',
  'Укажите причину расхождения': 'Farq sababini kiriting',
  Длительность: 'Davomiylik',
  Ожидалось: 'Kutilgan',
  'Не удалось загрузить смену': 'Smenani yuklab boʻlmadi',
  'Откройте смену, чтобы принимать заказы и оплаты.':
    'Buyurtma va toʻlovlarni qabul qilish uchun smenani oching.',
  'Заказы и оплаты принимаются только в открытой смене.':
    'Buyurtma va toʻlovlar faqat ochiq smenada qabul qilinadi.',
  'Смена открыта': 'Smena ochiq',
  'Смена № {id}': 'Smena № {id}',
  'Открыта: {date} · {name}': 'Ochilgan: {date} · {name}',
  'Открыта {date} · {name}': 'Ochilgan {date} · {name}',
  'Закрыта {date} · {name}': 'Yopilgan {date} · {name}',
  'Отчёты смены': 'Smena hisobotlari',
  'Всего {count} в истории': 'Tarixda jami {count}',
  'История смен': 'Smenalar tarixi',
  'Все статусы': 'Barcha holatlar',
  'Смен пока нет': 'Hozircha smenalar yoʻq',
  'Откройте первую смену, чтобы начать работу.': 'Ishni boshlash uchun birinchi smenani oching.',
  'Перейти к текущей смене': 'Joriy smenaga oʻtish',
  'Не удалось открыть смену': 'Smenani ochib boʻlmadi',

  // Отчёт смены
  Время: 'Vaqt',
  Скидки: 'Chegirmalar',
  'В оплаченных заказах': 'Toʻlangan buyurtmalarda',
  'Открытые заказы': 'Ochiq buyurtmalar',
  'на сумму {sum}': 'jami {sum}',
  'Незакрытых заказов нет': 'Yopilmagan buyurtmalar yoʻq',
  'Оплат пока не было': 'Hozircha toʻlovlar boʻlmagan',
  'Оплаченных заказов пока нет': 'Hozircha toʻlangan buyurtmalar yoʻq',
  Касса: 'Kassa',
  'Сверка наличных при закрытии': 'Yopishda naqd pulni solishtirish',
  'Наличные в кассе на текущий момент': 'Hozirgi paytda kassadagi naqd pul',
  'Начало смены': 'Smena boshi',
  'Наличные оплаты': 'Naqd toʻlovlar',
  'Расходы наличными': 'Naqd xarajatlar',
  'Ожидается в кассе': 'Kassada kutilmoqda',
  Фактически: 'Haqiqatda',
  'При открытии: ': 'Ochishda: ',
  'При закрытии: ': 'Yopishda: ',
  '{count} за смену': 'Smena davomida {count}',
  'Приход и расход наличных': 'Naqd pul kirimi va chiqimi',
  'Операций не было': 'Amallar boʻlmagan',
  'Приход и расход наличных за смену появятся здесь.':
    'Smena davomidagi naqd pul kirimi va chiqimi shu yerda koʻrinadi.',
  Излишек: 'Ortiqcha',
  Недостача: 'Kamomad',
  'Без расхождений': 'Farqsiz',

  // Приход и расход наличных
  'Не больше {amount} сум — столько ожидается в кассе':
    'Koʻpi bilan {amount} soʻm — kassada shuncha boʻlishi kutilmoqda',
  'Укажите комментарий к операции': 'Amalga izoh kiriting',
  'Приход наличных': 'Naqd pul kirimi',
  'Наличные, добавленные в кассу в течение смены.': 'Smena davomida kassaga qoʻshilgan naqd pul.',
  'Например: размен из сейфа': 'Masalan: seyfdan mayda pul',
  'Провести приход': 'Kirimni qayd etish',
  'Приход проведён': 'Kirim qayd etildi',
  'Расход наличных': 'Naqd pul chiqimi',
  'Наличные, выданные из кассы в течение смены.': 'Smena davomida kassadan berilgan naqd pul.',
  'Например: инкассация, оплата поставщику': 'Masalan: inkassatsiya, yetkazib beruvchiga toʻlov',
  'касса|Провести расход': 'Chiqimni qayd etish',
  'касса|Расход проведён': 'Chiqim qayd etildi',
  'В кассе нет наличных для расхода': 'Kassada chiqim uchun naqd pul yoʻq',
  'Доступно в кассе: {amount}': 'Kassada mavjud: {amount}',
  'Изъять всё': 'Hammasini olish',
  'Сейчас в кассе: {amount}': 'Hozir kassada: {amount}',
} satisfies Dict;
