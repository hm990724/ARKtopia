import type {ReactNode} from 'react';

export default function SignalScope({children}:{children:ReactNode}){
 return <div className="ark-signal-housing">
  {/* eslint-disable-next-line @next/next/no-img-element */}
  <img src="/assets/gameplay/facility/signal-scanner.webp" alt="" decoding="async"/>
  <div className="ark-signal-glass">{children}</div>
 </div>;
}
