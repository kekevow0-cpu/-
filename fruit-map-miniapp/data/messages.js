const messages = [
  {
    id: 'm001',
    title: '赣南脐橙供应商',
    role: 'supplier',
    avatarText: '橙',
    tag: '询价中',
    lastMessage: '您好，10 吨脐橙可以按周分批发货。',
    time: '09:42',
    unread: 2,
    origin: '赣南信丰脐橙基地',
    fruit: '柑橘',
    messages: [
      { from: 'other', text: '您好，看到您收藏了赣南脐橙基地，需要报价吗？', time: '09:20' },
      { from: 'me', text: '想了解 10 吨采购价和发货周期。', time: '09:28' },
      { from: 'other', text: '10 吨脐橙可以按周分批发货，价格 4.6 元/斤起。', time: '09:42' }
    ]
  },
  {
    id: 'm002',
    title: '陕西洛川苹果合作社',
    role: 'supplier',
    avatarText: '苹',
    tag: '待确认',
    lastMessage: '礼盒装规格已经发您，请确认。',
    time: '昨天',
    unread: 0,
    origin: '陕西洛川苹果合作社',
    fruit: '苹果',
    messages: [
      { from: 'other', text: '礼盒装规格已经发您，请确认。', time: '昨天' },
      { from: 'me', text: '收到，我确认后回复。', time: '昨天' }
    ]
  },
  {
    id: 'm003',
    title: '华东生鲜采购部',
    role: 'buyer',
    avatarText: '采',
    tag: '采购意向',
    lastMessage: '我们想看一下阳光玫瑰的到仓价。',
    time: '周一',
    unread: 1,
    origin: '云南宾川阳光玫瑰基地',
    fruit: '葡萄',
    messages: [
      { from: 'other', text: '我们想看一下阳光玫瑰的到仓价。', time: '周一' },
      { from: 'me', text: '可以，稍后给您发分级报价。', time: '周一' }
    ]
  },
  {
    id: 'm004',
    title: '海南热带水果档口',
    role: 'supplier',
    avatarText: '芒',
    tag: '样品沟通',
    lastMessage: '芒果样品明天寄出，单号随后同步。',
    time: '周日',
    unread: 0,
    origin: '海南三亚芒果种植园',
    fruit: '热带水果',
    messages: [
      { from: 'me', text: '麻烦寄一份样品到上海仓。', time: '周日' },
      { from: 'other', text: '芒果样品明天寄出，单号随后同步。', time: '周日' }
    ]
  }
]

module.exports = messages