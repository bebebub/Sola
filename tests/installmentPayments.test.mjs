import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source=await readFile(new URL('../src/features/finance/installmentPayments.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const finance=await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

const fixture=()=>({
  item:{id:'loan-1',title:'Kulkas',provider:'Kredivo',monthly:250000,term:4,paid:1,wallet:'BCA · Papa'},
  installments:[{id:'loan-1',title:'Kulkas',provider:'Kredivo',monthly:250000,term:4,paid:1,wallet:'BCA · Papa'}],
  transactions:[],wallets:[{id:'w1',name:'BCA',owner:'Papa',balance:1000000,type:'Bank'},{id:'w2',name:'Tunai',owner:'Bersama',balance:500000,type:'Tunai'}],
  paymentKeys:[],actor:'Papa',date:'2026-12-15'
});

test('a marked installment payment debits one chosen wallet and records one expense',()=>{
  const batch=finance.buildInstallmentPaymentBatch(fixture());
  assert.equal(batch.installments[0].paid,2);
  assert.equal(batch.wallets[0].balance,750000);
  assert.equal(batch.wallets[1].balance,500000);
  assert.equal(batch.transactions.length,1);
  assert.equal(batch.transactions[0].kind,'expense');
  assert.deepEqual(batch.paymentKeys,['loan-1:2']);
});

test('a duplicate payment key or payment transaction cannot debit twice',()=>{
  const initial=fixture();const first=finance.buildInstallmentPaymentBatch(initial);
  assert.equal(finance.buildInstallmentPaymentBatch({...initial,paymentKeys:first.paymentKeys}),null);
  assert.equal(finance.buildInstallmentPaymentBatch({...initial,transactions:first.transactions}),null);
});

test('paid installments cannot exceed the chosen term',()=>{
  const initial=fixture();initial.item.paid=initial.item.term;
  assert.equal(finance.buildInstallmentPaymentBatch(initial),null);
});
