import type { Language } from '../i18n'

/**
 * Static customer information pages (F3).
 *
 * The shop has not finalised the return/refund rules (decision D7) or the
 * delivery-fee method (D1), so every statement below is either already true in
 * the code (Viber confirmation, 3-day after-sales window, consignment receipt)
 * or points the customer at the shop. No promise is invented here.
 */
export type InfoPageId = 'about' | 'contact' | 'faq' | 'delivery-policy' | 'return-refund-policy'

export const INFO_PAGE_IDS: InfoPageId[] = [
  'about',
  'contact',
  'faq',
  'delivery-policy',
  'return-refund-policy',
]

export type InfoSection = { heading: string; body: string[] }
export type InfoPageContent = {
  eyebrow: string
  title: string
  intro: string
  sections: InfoSection[]
}

export const infoPages: Record<InfoPageId, Record<Language, InfoPageContent>> = {
  about: {
    my: {
      eyebrow: 'ကျွန်ုပ်တို့အကြောင်း',
      title: 'MAX-X Moto',
      intro:
        'ဆိုင်ကယ်စီးသူများအတွက် ဦးထုပ်၊ အကာအကွယ်၊ အဝတ်အစား၊ အိတ်နှင့် အပိုပစ္စည်းများကို ရွေးချယ်ရောင်းချပေးနေသည့် ဆိုင်ကယ်အသုံးအဆောင် ဆိုင်ဖြစ်ပါသည်။',
      sections: [
        {
          heading: 'ကျွန်ုပ်တို့၏ ကတိ',
          body: [
            'ပစ္စည်းတစ်ခုချင်းစီ၏ စျေးနှုန်းနှင့် လက်ကျန်ကို ဝက်ဘ်ဆိုက်တွင် တိုက်ရိုက် ပြသထားပါသည်။',
            'ပို့ဆောင်ခနှင့် ပို့ဆောင်မှု အသေးစိတ်ကို အော်ဒါတင်ပြီးနောက် Viber တွင် အတည်ပြုပါသည်။',
            'မှာယူမှုနှင့် ပတ်သက်၍ မေးခွန်းရှိပါက ဖုန်း သို့မဟုတ် Viber ဖြင့် ဆက်သွယ်နိုင်ပါသည်။',
          ],
        },
        {
          heading: 'ဆက်သွယ်ရန်',
          body: [
            'ဖုန်း/Viber: ၀၉-၉၇၄ ၈၈၀ ၇၀၉',
            'ဆိုင်ဖွင့်ချိန်: တနင်္လာ – စနေ၊ နံနက် ၉:၀၀ – ညနေ ၅:၀၀',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'About us',
      title: 'MAX-X Moto',
      intro:
        'A motorcycle parts and accessories shop for riders: helmets, protection, riding apparel, luggage and the small parts that keep a bike going.',
      sections: [
        {
          heading: 'What we promise',
          body: [
            'Prices and stock are shown live on the website for every product.',
            'Delivery charges and delivery details are confirmed on Viber after the order is placed.',
            'Questions about an order can be answered by phone or Viber.',
          ],
        },
        {
          heading: 'Contact',
          body: ['Phone / Viber: 09-974880709', 'Shop hours: Monday – Saturday, 9:00 AM – 5:00 PM'],
        },
      ],
    },
  },
  contact: {
    my: {
      eyebrow: 'ဆက်သွယ်ရန်',
      title: 'ဆိုင်နှင့် ဆက်သွယ်ရန်',
      intro:
        'အော်ဒါ၊ ပို့ဆောင်မှု၊ ငွေပေးချေမှု သို့မဟုတ် ပစ္စည်းအကြောင်း မေးခွန်းများအတွက် ဖုန်း သို့မဟုတ် Viber ဖြင့် ဆက်သွယ်ပါ။',
      sections: [
        {
          heading: 'ဖုန်းနှင့် Viber',
          body: [
            'ဖုန်း: ၀၉-၉၇၄ ၈၈၀ ၇၀၉',
            'Viber: အထက်ပါ နံပါတ်ကို Viber တွင် ရှာပြီး မက်ဆေ့ခ်ျ ပို့နိုင်ပါသည်။',
            'ဆိုင်ဖွင့်ချိန်: တနင်္လာ – စနေ၊ နံနက် ၉:၀၀ – ညနေ ၅:၀၀',
          ],
        },
        {
          heading: 'ဆက်သွယ်မည့်အခါ ပြင်ထားရန်',
          body: [
            'အော်ဒါနံပါတ် (MAXX-…) ကို အသင့်ထားပါ။ အော်ဒါ မတင်ရသေးပါက လိုချင်သည့် ပစ္စည်း၏ အမည် သို့မဟုတ် SKU ကို ပြောပါ။',
            'ပစ္စည်း မှား/ပျက်စီး/မရောက်ပါက “အရောင်းနောက်ပိုင်း အကူအညီ” မှ တင်ပြပြီးမှ ဆက်သွယ်ပါ။',
          ],
        },
        {
          heading: 'အော်ဒါ အခြေအနေ',
          body: [
            'အကောင့်ဝင်ထားပါက “အော်ဒါများ” စာမျက်နှာတွင် အခြေအနေ အပြည့်အစုံ ကြည့်နိုင်ပါသည်။',
            'အကောင့်မရှိပါက အော်ဒါနံပါတ်နှင့် ဖုန်းနံပါတ်ဖြင့် ခြေရာခံနိုင်ပါသည်။',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'Contact us',
      title: 'Talk to the shop',
      intro:
        'For order, delivery, payment or product questions, reach us by phone or Viber.',
      sections: [
        {
          heading: 'Phone and Viber',
          body: [
            'Phone: 09-974880709',
            'Viber: find the same number in Viber and send a message.',
            'Shop hours: Monday – Saturday, 9:00 AM – 5:00 PM',
          ],
        },
        {
          heading: 'Have this ready',
          body: [
            'Keep the order number (MAXX-…) with you. If you have not ordered yet, have the product name or SKU ready.',
            'For a wrong, damaged or missing item, submit an after-sales request from the order screen first.',
          ],
        },
        {
          heading: 'Order status',
          body: [
            'Signed in? The “My orders” page shows the full status and timeline.',
            'No account? Track with the order number and the phone number used at checkout.',
          ],
        },
      ],
    },
  },
  'delivery-policy': {
    my: {
      eyebrow: 'မူဝါဒ',
      title: 'ပို့ဆောင်ရေး မူဝါဒ',
      intro:
        'အော်ဒါတင်ပြီးနောက် ဆိုင်မှ Viber တွင် ပို့ဆောင်မှု နည်းလမ်းနှင့် ပို့ဆောင်ခကို အတည်ပြုပါသည်။ အတည်ပြုပြီးမှ ပစ္စည်း ပို့ဆောင်ပါသည်။',
      sections: [
        {
          heading: 'ပို့ဆောင်မှု နည်းလမ်းများ',
          body: [
            'တိုက်ရိုက် ပို့ဆောင်ရေး — မြို့တွင်း လိပ်စာသို့ ဆိုင်မှ ပို့ဆောင်ပေးသည်။',
            'ဘတ်စ်ဂိတ် / ယာဉ်လိုင်း — ယာဉ်လိုင်းဖြင့် ပို့ပြီး သတ်မှတ်ဂိတ်တွင် လာယူရသည်။',
            'တိုင်ပင်ရန် — မည်သည့်နည်းလမ်း အဆင်ပြေသည်ကို Viber တွင် ဆိုင်နှင့် တိုင်ပင်နိုင်သည်။',
          ],
        },
        {
          heading: 'ပို့ဆောင်ခ',
          body: [
            'ပို့ဆောင်ခသည် မြို့နယ်၊ ဂိတ်နှင့် ယာဉ်လိုင်းအပေါ် မူတည်ပါသည်။',
            'အော်ဒါတင်ချိန်တွင် “Viber မှ အတည်ပြုမည်” ဟု ပြထားပါက ဆိုင်မှ အတည်ပြုသည့် ပမာဏကို သိရှိပြီးမှ ငွေပေးချေပါ။',
          ],
        },
        {
          heading: 'ပို့ဆောင်ချိန်',
          body: [
            'ငွေပေးချေမှု အတည်ပြုပြီး ပစ္စည်း အသင့်ဖြစ်သည်နှင့် ပို့ဆောင်ပါသည်။',
            'ရန်ကုန်မြို့တွင်း နံနက် ၉:၃၀ မတိုင်မီ တင်ထားသော အော်ဒါများအတွက် နေ့ချင်း ပို့ဆောင်ရန် ကြိုးစားပါသည်။ ရာသီဥတု၊ လမ်းကြောင်းနှင့် လက်ကျန်အပေါ် မူတည်၍ နောက်ကျနိုင်ပါသည်။',
          ],
        },
        {
          heading: 'ပစ္စည်းလွှဲ ပြေစာနှင့် ခြေရာခံခြင်း',
          body: [
            'ဘတ်စ်ဂိတ်ဖြင့် ပို့သည့်အခါ ယာဉ်လိုင်း၏ ပစ္စည်းလွှဲ ပြေစာပုံကို အော်ဒါအသေးစိတ်တွင် ပြပါသည်။',
            'အော်ဒါနံပါတ်နှင့် ဖုန်းနံပါတ်ဖြင့် “အော်ဒါ ခြေရာခံရန်” စာမျက်နှာတွင် အခြေအနေ ကြည့်နိုင်ပါသည်။',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'Policy',
      title: 'Delivery policy',
      intro:
        'After an order is placed, the shop confirms the delivery method and the delivery charge on Viber. The parts are dispatched after that confirmation.',
      sections: [
        {
          heading: 'Delivery methods',
          body: [
            'Direct delivery — the shop delivers to an address inside the township.',
            'Bus gate / transport line — the parts travel with a transport company and are collected at the named gate.',
            'Consult — ask the shop on Viber which method works for your township.',
          ],
        },
        {
          heading: 'Delivery charge',
          body: [
            'The charge depends on the township, the gate and the transport company.',
            'When checkout shows “to be confirmed on Viber”, pay only after the shop has confirmed the amount.',
          ],
        },
        {
          heading: 'Delivery time',
          body: [
            'Parts are dispatched once the payment is verified and the order is ready.',
            'Same-day delivery is attempted for Yangon orders placed before 9:30 AM. Weather, routes and stock can delay it.',
          ],
        },
        {
          heading: 'Consignment receipt and tracking',
          body: [
            'For bus-gate shipments the transport company’s consignment receipt image is shown on the order detail page.',
            'Track the status on the “Track your order” page with the order number and phone number.',
          ],
        },
      ],
    },
  },
  'return-refund-policy': {
    my: {
      eyebrow: 'မူဝါဒ',
      title: 'ပြန်အပ်ခြင်း / ငွေပြန်အမ်းခြင်း မူဝါဒ',
      intro:
        'ပစ္စည်း မှားခြင်း၊ ပျက်စီးခြင်း၊ လျော့နည်းခြင်း သို့မဟုတ် မရောက်ခြင်း ရှိပါက ပစ္စည်းရောက်ပြီး ၃ ရက်အတွင်း တင်ပြပါ။ ဆိုင်မှ စစ်ဆေးပြီးမှ ဆုံးဖြတ်ပါသည်။',
      sections: [
        {
          heading: 'တင်ပြနိုင်သည့် အခြေအနေများ',
          body: [
            'ပစ္စည်း မှားရောက်ခြင်း',
            'ပစ္စည်း ပျက်စီးခြင်း',
            'ပစ္စည်း လျော့နည်းခြင်း',
            'ပစ္စည်း မရောက်ခြင်း',
            'ပြန်အပ်လိုခြင်း',
          ],
        },
        {
          heading: 'တင်ပြပုံ',
          body: [
            '“အော်ဒါများ” မှ သက်ဆိုင်ရာ အော်ဒါကို ဖွင့်ပြီး “အရောင်းနောက်ပိုင်း အကူအညီ” ကို နှိပ်ပါ။',
            'ဖြစ်ပျက်ခဲ့သည့် အခြေအနေ၊ သက်ဆိုင်ရာ ပစ္စည်းနှင့် ဓာတ်ပုံလင့်ခ်များ ထည့်ပါ။ အော်ဒါနံပါတ်နှင့် ဖုန်းနံပါတ်ကို အသင့်ထားပါ။',
          ],
        },
        {
          heading: 'စစ်ဆေးခြင်းနှင့် ဆုံးဖြတ်ခြင်း',
          body: [
            'ဆိုင်မှ တင်ပြမှုနှင့် ဓာတ်ပုံများကို စစ်ဆေးပြီး လိုအပ်ပါက ဖုန်း သို့မဟုတ် Viber ဖြင့် ဆက်သွယ်ပါမည်။',
            'ပြန်အပ်ခြင်း သို့မဟုတ် ငွေပြန်အမ်းခြင်း ဖြစ်ပါက နည်းလမ်းနှင့် အချိန်ကို ဆိုင်မှ တစ်ခုချင်း အတည်ပြုပါမည်။ အော်ဒါတင်ပြီးချင်း အလိုအလျောက် ငွေပြန်မအမ်းပါ။',
          ],
        },
        {
          heading: 'မတင်ပြနိုင်သည့် အခြေအနေ',
          body: [
            'အသုံးပြုပြီး သို့မဟုတ် ပျက်စီးစေပြီးသော ပစ္စည်းများအတွက် ဆိုင်မှ သီးခြား စစ်ဆေးဆုံးဖြတ်ပါသည်။',
            '၃ ရက်ကျော်ပြီးမှ တင်ပြပါက စစ်ဆေးနိုင်မည် မဟုတ်ပါ။',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'Policy',
      title: 'Return & refund policy',
      intro:
        'If an item is wrong, damaged, missing or never arrived, report it within 3 days of delivery. The shop reviews each case before deciding.',
      sections: [
        {
          heading: 'What you can report',
          body: ['Wrong item', 'Damaged item', 'Missing item', 'Not delivered', 'Return request'],
        },
        {
          heading: 'How to report',
          body: [
            'Open the order under “My orders” and choose “After-sales help”.',
            'Describe what happened, name the item and add photo links. Keep the order number and phone number ready.',
          ],
        },
        {
          heading: 'Review and outcome',
          body: [
            'The shop reviews the request and photos, and contacts you by phone or Viber if more detail is needed.',
            'If a return or refund applies, the shop confirms the method and timing for that case. Refunds are not issued automatically at checkout.',
          ],
        },
        {
          heading: 'What cannot be reported',
          body: [
            'Items that have been used or damaged after delivery are reviewed case by case.',
            'Reports made after the 3-day window cannot be reviewed.',
          ],
        },
      ],
    },
  },
  faq: {
    my: {
      eyebrow: 'အကူအညီ',
      title: 'မေးလေ့ရှိသောမေးခွန်းများ',
      intro: 'မှာယူခြင်း၊ ပို့ဆောင်ခြင်းနှင့် ပြန်အပ်ခြင်းအကြောင်း အမေးများသော မေးခွန်းများ။',
      sections: [
        {
          heading: 'အကောင့်ဖွင့်ရန် လိုအပ်ပါသလား?',
          body: [
            'မလိုအပ်ပါ။ ပစ္စည်းများကို အကောင့်မဖွင့်ဘဲ ကြည့်နိုင်၊ ဈေးခြင်းထဲ ထည့်နိုင်ပါသည်။ အော်ဒါတင်ချိန်တွင် ဖုန်းနံပါတ်ကို SMS ကုဒ်ဖြင့် အတည်ပြုရပါမည်။',
          ],
        },
        {
          heading: 'ပို့ဆောင်ခ ဘယ်လိုသိရမလဲ?',
          body: [
            'အော်ဒါတင်ပြီးနောက် ဆိုင်မှ Viber တွင် ပို့ဆောင်ခနှင့် ပို့ဆောင်မှု အသေးစိတ်ကို အတည်ပြုပါသည်။ အတည်ပြုမှ ရသေးပါက အော်ဒါအသေးစိတ်တွင် “Viber မှ အတည်ပြုမည်” ဟု ပြထားပါသည်။',
          ],
        },
        {
          heading: 'ငွေပေးချေမှုကို ဘယ်လိုအတည်ပြုပါသလဲ?',
          body: [
            'ဆိုင်မှ ငွေပေးချေနည်း အညွှန်ကြားချက်ကို Viber တွင် ပို့ပါသည်။ ငွေလွှဲပြီးပါက အထောက်အထား ပို့ပါ။ ဆိုင်မှ စစ်ဆေးအတည်ပြုပြီးမှသာ “ပေးချေပြီး” ဖြစ်ပါသည်။ ဓာတ်ပုံ တစ်ပုံတည်းဖြင့် အလိုအလျောက် မဖြစ်ပါ။',
          ],
        },
        {
          heading: 'အော်ဒါကို ဘယ်လိုခြေရာခံရမလဲ?',
          body: [
            '“အော်ဒါ ခြေရာခံရန်” စာမျက်နှာတွင် အော်ဒါနံပါတ် (MAXX-…) နှင့် အော်ဒါတင်စဉ် ဖုန်းနံပါတ်ကို ထည့်ပါ။ အကောင့်ဝင်ထားပါက “အော်ဒါများ” တွင် အခြေအနေ အပြည့်အစုံ ကြည့်နိုင်ပါသည်။',
          ],
        },
        {
          heading: 'အော်ဒါ ပယ်ဖျက်နိုင်ပါသလား?',
          body: [
            'ပစ္စည်း မပို့ဆောင်ရသေးပါက အော်ဒါအသေးစိတ်မှ ပယ်ဖျက်နိုင်ပါသည်။ မရတော့ပါက ဖုန်း သို့မဟုတ် Viber ဖြင့် ဆိုင်နှင့် ဆက်သွယ်ပါ။',
          ],
        },
        {
          heading: 'ပစ္စည်း မှား/ပျက်စီး/မရောက်ပါက?',
          body: [
            'အော်ဒါအသေးစိတ်မှ “အရောင်းနောက်ပိုင်း အကူအညီ” ကို နှိပ်ပြီး ပစ္စည်းရောက်ပြီး ၃ ရက်အတွင်း တင်ပြပါ။ ဆိုင်မှ စစ်ဆေးပြီး ဆက်သွယ်ပါမည်။',
          ],
        },
        {
          heading: 'အရေအတွက်အလိုက် အထူးစျေးနှုန်း ရှိပါသလား?',
          body: [
            'အရေအတွက်အလိုက် စျေးနှုန်း သတ်မှတ်ထားသော ပစ္စည်းများတွင် ပစ္စည်းစာမျက်နှာ၌ ပြထားပါသည်။ အတိအကျ စျေးနှုန်းကို အော်ဒါတင်ချိန် သို့မဟုတ် Viber တွင် အတည်ပြုပါသည်။',
          ],
        },
      ],
    },
    en: {
      eyebrow: 'Help',
      title: 'Frequently asked questions',
      intro: 'Common questions about ordering, delivery and returns.',
      sections: [
        {
          heading: 'Do I need an account?',
          body: [
            'No. You can browse and add products without an account. At checkout the phone number is verified with an SMS code.',
          ],
        },
        {
          heading: 'How do I know the delivery charge?',
          body: [
            'After the order is placed the shop confirms the delivery charge and details on Viber. Until then the order shows “to be confirmed on Viber”.',
          ],
        },
        {
          heading: 'How is a payment confirmed?',
          body: [
            'The shop sends payment instructions on Viber. Send the transfer evidence, and the shop verifies it before the payment status becomes “paid”. A screenshot alone does not mark an order paid.',
          ],
        },
        {
          heading: 'How do I track an order?',
          body: [
            'On the “Track your order” page, enter the order number (MAXX-…) and the phone number used at checkout. Signed-in customers see the full status under “My orders”.',
          ],
        },
        {
          heading: 'Can I cancel an order?',
          body: [
            'If the parts have not been dispatched, cancel from the order detail page. If the order can no longer be cancelled, contact the shop by phone or Viber.',
          ],
        },
        {
          heading: 'The item is wrong, damaged or missing',
          body: [
            'Open the order and choose “After-sales help” within 3 days of delivery. The shop reviews the request and contacts you.',
          ],
        },
        {
          heading: 'Are there quantity discounts?',
          body: [
            'Products with quantity pricing show it on the product page. The final price is confirmed when the order is placed or on Viber.',
          ],
        },
      ],
    },
  },
}
