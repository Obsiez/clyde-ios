# Link Bank SMS — Complete 1:1 Interface Blueprint

This file archives the exact UI implementation of the **Link Bank SMS** feature for Credit Card accounts in `src/components/CustomerManager.tsx`, so it can be restored 1:1 at any time.

---

## 1. Required Icon Imports (`src/components/CustomerManager.tsx`)

From `@solar-icons/react` (or local Solar icon wrapper imports):

```ts
import {
  CloseCircleIcon,
  RefreshIcon,
  SmartphoneIcon,
  TranslationIcon,
} from '../components/SolarIcons'; // or exact Solar icon import module used in CustomerManager.tsx
```

Required shared UI components & helpers:
- `ModalPortal` from `./ModalPortal`
- `SolarIcon` from `./SolarIcons`
- `triggerHaptic` from `../lib/haptics` (or existing haptics helper in `CustomerManager.tsx`)
- CSS utility classes: `surface-subcard`, `sig-btn-surface`, `glass-modal`, `animate-backdrop-blur`, `animate-slide-up`

---

## 2. State Variables (inside `CustomerManager`)

Previously located around lines `1010–1014` in `src/components/CustomerManager.tsx`, immediately after `isSavingEdit`:

```tsx
 // UI-only state for Credit Card Link Bank SMS interface (backend wiring deferred)
 const [isBankSmsModalOpen, setIsBankSmsModalOpen] = useState(false);
 const [linkedBankSmsLabels, setLinkedBankSmsLabels] = useState<Record<string, string>>({});
 const [draftBankSmsLabel, setDraftBankSmsLabel] = useState('');
 const [bankSmsLoadAttempted, setBankSmsLoadAttempted] = useState(false);
```

---

## 3. Create Account Popup Interface

Previously located in `src/components/CustomerManager.tsx` inside the Create Customer modal's 2-column grid (`grid grid-cols-1 sm:grid-cols-2 gap-4`), right after the Card / Account Name column (`newAccountType === 'credit_card'` branch, before the standard `else` Phone Number branch):

```tsx
                      {newAccountType === 'credit_card' ? (
                        <div className="space-y-1.5">
                          <label className={lang === 'bn' ? 'text-[11px] text-slate-500 dark:text-slate-400 font-medium tracking-normal' : 'micro-mono-label text-slate-600 dark:text-slate-300 font-medium'}>
                            {lang === 'bn' ? 'ব্যাংক SMS লিংক' : 'Link Bank SMS'}
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('single');
                              setBankSmsLoadAttempted(false);
                              setIsBankSmsModalOpen(true);
                            }}
                            className="w-full px-4 py-2.5 bg-white/60 hover:bg-white/90 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] border border-slate-900/[0.14] dark:border-white/[0.14] rounded-2xl text-slate-700 dark:text-slate-200 text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors text-left min-w-0"
                          >
                            <SolarIcon icon={TranslationIcon} weight="Bold" className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                            <span className="truncate">
                              {draftBankSmsLabel || (lang === 'bn' ? 'ডিভাইস SMS থেকে বাছাই করুন' : 'Choose from Device SMS')}
                            </span>
                          </button>
                        </div>
                      ) : (
                        /* Standard account Phone Number input + Pick Contact button */
                      )}
```

---

## 4. Edit Account Popup Interface

Previously located in `src/components/CustomerManager.tsx` inside the Edit Customer modal's 2-column grid (`grid grid-cols-1 sm:grid-cols-2 gap-4`), right after the Card / Account Name column (`editAccountType === 'credit_card'` branch, before the standard `else` Mobile Number branch):

```tsx
              {editAccountType === 'credit_card' ? (
                <div className="space-y-1.5">
                  <label className={`block ${lang === 'bn' ? 'text-[11px] font-medium text-slate-500 dark:text-slate-400 tracking-normal' : 'micro-mono-label text-slate-500 dark:text-slate-400 font-medium'}`}>
                    {lang === 'bn' ? 'ব্যাংক SMS লিংক' : 'Link Bank SMS'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('single');
                      setBankSmsLoadAttempted(false);
                      setIsBankSmsModalOpen(true);
                    }}
                    className="w-full px-4 py-2.5 border border-slate-900/[0.14] dark:border-white/[0.14] rounded-2xl bg-white/60 hover:bg-white/90 dark:bg-white/[0.05] dark:hover:bg-white/[0.09] text-slate-700 dark:text-slate-200 text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors text-left min-w-0"
                  >
                    <SolarIcon icon={TranslationIcon} weight="Bold" className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                    <span className="truncate">
                      {(selectedCustomer && linkedBankSmsLabels[selectedCustomer.id]) || (lang === 'bn' ? 'ডিভাইস SMS থেকে বাছাই করুন' : 'Choose from Device SMS')}
                    </span>
                  </button>
                </div>
              ) : (
                /* Standard account Mobile Number input + Pick Contact button */
              )}
```

---

## 5. Customer Ledger Action Button Interface

Previously located in `src/components/CustomerManager.tsx` inside the `SEND REMINDERS / ACTIONS` row (`!mt-4 pt-3.5 border-t border-slate-900/[0.06] dark:border-white/[0.07] flex flex-wrap gap-2 relative z-10`), right before the `Delete Account` button:

```tsx
 {selectedCustomer.accountType === 'credit_card' ? (
   <button
     type="button"
     onClick={() => {
       triggerHaptic('single');
       setBankSmsLoadAttempted(false);
       setIsBankSmsModalOpen(true);
     }}
     className="w-full h-10 px-4 sig-btn-surface border font-medium rounded-full flex items-center justify-center gap-2 cursor-pointer text-xs sm:text-[13px] transition-all touch-press"
   >
     <SolarIcon icon={TranslationIcon} weight="Bold" className="w-4 h-4 shrink-0" />
     <span>
       {linkedBankSmsLabels[selectedCustomer.id]
         ? (lang === 'bn'
             ? `সেন্ডার যুক্ত: ${linkedBankSmsLabels[selectedCustomer.id]}`
             : `Sender Connected: ${linkedBankSmsLabels[selectedCustomer.id]}`)
         : (lang === 'bn' ? 'ব্যাংক SMS লিংক করুন' : 'Link Bank SMS')}
     </span>
   </button>
 ) : (
   selectedCustomer.phone && selectedCustomer.outstandingDue > 0 && (
   <>
     {/* Remind on WhatsApp + Send via SMS buttons */}
   </>
   )
 )}
```

---

## 6. Link Bank SMS Popup / Modal Interface

Previously located at the bottom of `src/components/CustomerManager.tsx` (lines `6024–6104`), immediately before `{pendingPhotoCrop && (<ContactPhotoCropModal ... />)}`:

```tsx
  {isBankSmsModalOpen && (
    <ModalPortal lockScroll={true}>
      <div className="fixed inset-0 z-[170] flex items-end sm:items-center justify-center p-3 sm:p-4 no-select overflow-hidden">
        <div
          className="absolute inset-0 bg-slate-950/32 dark:bg-black/48 animate-backdrop-blur"
          onClick={() => setIsBankSmsModalOpen(false)}
        />
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'ব্যাংক SMS লিংক করুন' : 'Link Bank SMS'}
          className="glass-modal w-full sm:max-w-[440px] rounded-[2rem] sm:rounded-[30px] border shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col relative z-10 animate-slide-up"
        >
          <div className="flex justify-center pt-3 pb-1 sm:hidden shrink-0">
            <div className="w-10 h-1 bg-slate-400/40 dark:bg-white/20 rounded-full" />
          </div>
          <div className="px-5 pt-3 sm:pt-5 pb-4 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] flex items-center justify-center shrink-0">
                <SolarIcon icon={TranslationIcon} weight="Bold" className="w-4.5 h-4.5 text-slate-900 dark:text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base font-medium text-slate-950 dark:text-white tracking-tight truncate">
                  {lang === 'bn' ? 'ব্যাংক SMS লিংক করুন' : 'Link Bank SMS'}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tick');
                setIsBankSmsModalOpen(false);
              }}
              className="w-8 h-8 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            >
              <SolarIcon icon={CloseCircleIcon} weight="Bold" className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 space-y-4 overflow-y-auto">
            <div className="p-4 rounded-2xl surface-subcard border text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] mx-auto flex items-center justify-center">
                <SolarIcon icon={SmartphoneIcon} className="w-5 h-5 text-slate-600 dark:text-slate-300" />
              </div>
              <p className="text-sm font-medium text-slate-950 dark:text-white">
                {bankSmsLoadAttempted
                  ? (lang === 'bn' ? 'এখনও কোনো ব্যাংক SMS পাওয়া যায়নি' : 'Device SMS reading not connected yet')
                  : (lang === 'bn' ? 'ডিভাইস থেকে ব্যাংক SMS লোড করুন' : 'Choose from Device SMS')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'ব্যাংক SMS অটো-সিঙ্ক সুবিধাটি পরবর্তীতে যুক্ত করা হবে। আপাতত ইন্টারফেসটি প্রস্তুত রাখা হয়েছে।'
                  : 'Bank SMS detection will be wired up later. The interface is ready to link a sender once connected.'}
              </p>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('single');
                  setBankSmsLoadAttempted(true);
                }}
                className="flex-1 py-2.5 px-4 sig-btn-surface border rounded-full text-xs sm:text-sm font-medium flex items-center justify-center gap-2 cursor-pointer touch-press"
              >
                <SolarIcon icon={RefreshIcon} className="w-4 h-4 shrink-0" />
                <span>{lang === 'bn' ? 'SMS লোড করুন' : 'Load SMS'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsBankSmsModalOpen(false)}
                className="py-2.5 px-5 bg-slate-900/[0.05] hover:bg-slate-900/[0.1] dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 rounded-full text-xs sm:text-sm font-medium cursor-pointer transition-colors"
              >
                {lang === 'bn' ? 'বন্ধ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  )}
```
