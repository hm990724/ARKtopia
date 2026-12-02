import type {V10} from './game-v10';
import {cap} from './sim';

export const SUPPLY_CATALOG = {
 food:{name:'식량',price:90,quantity:3,resource:'food'},
 med:{name:'의약품',price:145,quantity:2,resource:'medicine'},
 parts:{name:'부품',price:115,quantity:3,resource:'parts'},
 filter:{name:'필터',price:170,quantity:2,resource:'filters'},
 battery:{name:'예비 전지',price:120,quantity:2,resource:'electricCells'},
 fuel:{name:'연료',price:110,quantity:4,resource:'fuel'},
 room:{name:'격리 공간',price:480,quantity:1,resource:'rooms'},
 cage:{name:'우리 조립 부품',price:260,quantity:2,resource:'parts'},
 serum:{name:'억제 혈청',price:360,quantity:1,resource:'mutantSerum'}
} as const;
export type SupplyKind=keyof typeof SUPPLY_CATALOG;

/** Caller adds context-specific logging. The shop and requisitions share actual costs and quantities. */
export function buySupply(s:V10,kind:SupplyKind):V10{
 const item=SUPPLY_CATALOG[kind];
 if(!item||s.credits<item.price)return s;
 const n={...s,credits:s.credits-item.price,[item.resource]:s[item.resource]+item.quantity};
 if(kind==='battery')n.flashlight=cap(n.flashlight+35);
 return n;
}
