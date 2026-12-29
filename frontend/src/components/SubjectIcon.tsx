import React from 'react';
import {
  BookOpen,
  Calculator,
  FlaskConical,
  Globe2,
  Languages,
  Sparkles,
  GraduationCap,
} from 'lucide-react';

export const SubjectIcon: React.FC<{ icon: string; className?: string }> = ({
  icon,
  className = 'w-6 h-6',
}) => {
  switch (icon) {
    case 'Calculator':
      return <Calculator className={className} />;
    case 'Languages':
      return <Languages className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    case 'FlaskConical':
      return <FlaskConical className={className} />;
    case 'Globe2':
      return <Globe2 className={className} />;
    case 'BookOpen':
      return <BookOpen className={className} />;
    default:
      return <GraduationCap className={className} />;
  }
};
