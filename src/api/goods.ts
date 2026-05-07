import { GoodsType } from '@/lib/bookTypes';

export const goodsTypes: { value: GoodsType; label: string; emoji: string; price: number; sampleImage: string }[] = [
  { 
    value: 'card', 
    label: '캐릭터 카드', 
    emoji: '🃏', 
    price: 2900,
    sampleImage: 'https://images.unsplash.com/photo-1608889335941-32ac5f2041b9?w=400&h=400&fit=crop'
  },
  { 
    value: 'keychain', 
    label: '키링', 
    emoji: '🔑', 
    price: 9900,
    sampleImage: 'https://images.unsplash.com/photo-1634582092464-2c3ed8d7fa34?w=400&h=400&fit=crop'
  },
  { 
    value: 'poster', 
    label: '포스터', 
    emoji: '🖼️', 
    price: 5900,
    sampleImage: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=400&h=400&fit=crop'
  },
  { 
    value: 'logo', 
    label: '다이어리', 
    emoji: '📔', 
    price: 9900,
    sampleImage: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400&h=400&fit=crop'
  },
];

export const bookTypes: { value: string; label: string; price: number; sampleImage: string; features: string[] }[] = [
  {
    value: 'basic',
    label: '베이직 동화책',
    price: 19900,
    sampleImage: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&h=500&fit=crop',
      features: ['양장 제본', '고급 용지 (150g/㎡)', '20페이지', '무료 배송']
  },
  {
    value: 'premium',
    label: '프리미엄 동화책',
    price: 29900,
    sampleImage: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&h=500&fit=crop',
    features: ['하드커버 양장본', '프리미엄 아트지 (200g/㎡)', '32페이지', '고급 선물 포장', '무료 배송']
  }
];
