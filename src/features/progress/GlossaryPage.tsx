import { useNavigate } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { GLOSSARY } from '@/i18n/es';
import { Card, PageHeader, SectionTitle } from '@/components/ui';

export function GlossaryPage() {
  const navigate = useNavigate();
  return (
    <div>
      <PageHeader
        title="Glosario"
        subtitle="Las siglas que vas a ver, explicadas sin tecnicismos."
        back={() => navigate(-1)}
      />
      <div className="space-y-3">
        {GLOSSARY.map((entry) => (
          <Card key={entry.term}>
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-sm font-black text-accent">
                {entry.term}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold">{entry.name}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{entry.explanation}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <SectionTitle>Para tener en cuenta</SectionTitle>
      <Card muted className="flex items-start gap-3">
        <BookOpen className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
        <p className="text-xs leading-relaxed text-muted">
          El 1RM es una estimación calculada a partir de tus series. La app no calcula VO₂ máx:
          solo lo guarda cuando lo ingresas o lo importas desde Apple Health.
        </p>
      </Card>
    </div>
  );
}
