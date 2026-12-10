// Approved live prices. Retain legacy IDs for historical subscription reconciliation.
export const TRAINER_BUNDLE_PLANS={
 coach:{price:"price_1UlFzZQbt1QbfDvhZV4HSmsk",legacyPrice:"price_1UePmrQbt1QbfDvhWWEXiwzj",product:"prod_VflJTOBo5fRQHs",amount:999,limit:20,credits:100},
 growing_coach:{price:"price_1UlFzbQbt1QbfDvhCxfKJghY",legacyPrice:"price_1UePmtQbt1QbfDvhAeCekkY6",product:"prod_VflJteJdKHMVAd",amount:2499,limit:50,credits:300}
} as const;
export const TRAINER_TRIAL_CREDITS=10;
export type TrainerBundlePlan=keyof typeof TRAINER_BUNDLE_PLANS;
export function bundlePlanFromPrice(price:string|undefined){return (Object.keys(TRAINER_BUNDLE_PLANS) as TrainerBundlePlan[]).find(k=>TRAINER_BUNDLE_PLANS[k].price===price)||null;}
