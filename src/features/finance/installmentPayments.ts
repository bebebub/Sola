export type InstallmentRecord = { id:string; title:string; provider:string; monthly:number; term:number; paid:number; wallet:string };
export type PaymentTransaction = { id:string; kind:string; title:string; category:string; amount:number; wallet:string; actor:string; date:string; merchant?:string };
export type PaymentWallet = { name:string; owner:string; balance:number };
/** Builds a single local-demo payment snapshot; callers must persist every returned collection together. */
export function buildInstallmentPaymentBatch<I extends InstallmentRecord,T extends PaymentTransaction,W extends PaymentWallet>(input:{
  item:I; installments:I[]; transactions:T[]; wallets:W[]; paymentKeys:string[]; actor:string; date:string;
}):{key:string;payment:T;installments:I[];transactions:T[];wallets:W[];paymentKeys:string[]}|null {
  const {item}=input;const sequence=item.paid+1;const key=`${item.id}:${sequence}`;
  if(sequence>item.term||input.paymentKeys.includes(key))return null;
  const payment={id:`installment-${item.id}-${sequence}`,kind:'expense' as const,title:`Cicilan ${item.title}`,category:'Cicilan',amount:item.monthly,wallet:item.wallet,actor:input.actor,date:input.date,merchant:item.provider} as T;
  if(input.transactions.some(transaction=>transaction.id===payment.id))return null;
  return {
    key,payment,
    installments:input.installments.map(value=>value.id===item.id&&value.paid===item.paid?{...value,paid:sequence}:value),
    transactions:[payment,...input.transactions],
    wallets:input.wallets.map(wallet=>`${wallet.name} · ${wallet.owner}`===item.wallet?{...wallet,balance:wallet.balance-item.monthly}:wallet),
    paymentKeys:[...input.paymentKeys,key],
  };
}
