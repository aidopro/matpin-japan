import type {Metadata} from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '맛핀 재팬 | 유튜버 일본 맛집 지도',
  description: '유튜버가 다녀간 도쿄, 오사카, 후쿠오카, 교토, 고베 맛집. 영상 속 메뉴와 일본어 주소를 확인하고 내 여행에 저장하세요.',
  icons: { icon: '/favicon.svg' },
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ko"><head><link rel="preload" href="/font/pretendard.woff2" as="font" type="font/woff2" crossOrigin="anonymous"/></head><body>{children}</body></html>;
}
