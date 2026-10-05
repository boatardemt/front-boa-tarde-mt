import { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';
import { ElectionCandidate } from '../lib/elections';

export default function ElectionCandidatePhoto({ candidate, className = 'h-14 w-14' }: { candidate: ElectionCandidate; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [candidate.photoUrl]);
  return <div className={`${className} shrink-0 overflow-hidden rounded-full border border-border bg-primary/5 flex items-center justify-center`}>
    {candidate.photoUrl && !failed
      ? <img src={candidate.photoUrl} alt={`Foto de ${candidate.name}`} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" onError={() => setFailed(true)} />
      : <UserRound className="h-5 w-5 text-secondary" aria-label="Foto não disponível" />}
  </div>;
}
