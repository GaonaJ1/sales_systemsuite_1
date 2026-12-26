const STEPS = [
  {
    number: '01',
    title: 'Lead',
    detail: 'Record who they are and how to reach them.',
  },
  {
    number: '02',
    title: 'Qualify',
    detail: 'Confirm the need, budget, decision maker and timing.',
  },
  {
    number: '03',
    title: 'Propose',
    detail: 'Send a quote that answers the stated need. Agree a follow-up date.',
  },
  {
    number: '04',
    title: 'Close',
    detail: 'Mark the deal Won or Lost and note why.',
  },
];

const CATEGORIES = [
  {
    title: 'Core products',
    detail: 'Items customers come in for.',
    focus: 'repeat · stock',
  },
  {
    title: 'Add-ons',
    detail: 'Accessories offered with a core product.',
    focus: 'upsell',
  },
  {
    title: 'Bundles',
    detail: 'Grouped items at one price.',
    focus: 'quote',
  },
  {
    title: 'Services',
    detail: 'Installation, delivery and support.',
    focus: 'margin',
  },
];

export function PlaybookView() {
  return (
    <div className="space-y-8">
      <section className="rounded-lg border border-line bg-surface">
        <div className="border-b border-line px-6 py-4">
          <h2 className="text-base font-semibold text-ink">
            Four-stage sales process
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Standard sequence for moving every opportunity from first contact to
            outcome
          </p>
        </div>
        <ol className="divide-y divide-line">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="grid grid-cols-1 gap-2 px-6 py-5 sm:grid-cols-12 sm:items-baseline"
            >
              <div className="flex items-baseline gap-3 sm:col-span-4">
                <span className="font-numeric text-xs font-medium text-accent">
                  {step.number}.
                </span>
                <h3 className="text-base font-semibold text-ink">
                  {step.title}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-ink-secondary sm:col-span-8 max-w-2xl">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="mb-3">
          <h2 className="text-base font-semibold text-ink">Catalog roles</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            How products and services contribute to revenue, quoting, and margin
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIES.map((category) => (
            <article
              key={category.title}
              className="flex h-full flex-col justify-between rounded-lg border border-line bg-surface p-5"
            >
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  {category.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {category.detail}
                </p>
              </div>
              <div className="mt-4 border-t border-line pt-3 font-numeric text-xs text-ink-muted">
                {category.focus}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
