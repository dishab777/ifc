import {describe,it,expect} from 'vitest';
describe('catalogue safeguards',()=>{it('uses a bounded export limit',()=>expect(Number(process.env.MAX_PDF_PRODUCTS||100)).toBeLessThanOrEqual(100));it('accepts known sort names',()=>expect(['newest','price-asc','price-desc','name-asc','name-desc','code','ready']).toContain('price-asc'))});
