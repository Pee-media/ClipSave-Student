import { Atom, BookOpen, Calculator, Code2, Languages } from 'lucide-react';
import type { CourseIconKey } from '../types/models';

export function CourseIcon({
  iconKey,
  className = 'w-5 h-5',
}: {
  iconKey: CourseIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case 'math':
      return <Calculator className={className} />;
    case 'physics':
      return <Atom className={className} />;
    case 'english':
      return <Languages className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'book':
    default:
      return <BookOpen className={className} />;
  }
}
