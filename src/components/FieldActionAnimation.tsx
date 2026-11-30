import type { FieldMotion } from '@/lib/field-events';
import './field-action-animation.css';

type Props = { motion: FieldMotion; action: string; alarm: boolean };

export default function FieldActionAnimation({ motion, action, alarm }: Props) {
  return <div className="field-action-animation" data-motion={motion} data-alarm={alarm} aria-hidden="true">
    <div className="field-action-prop"><i/><i/><i/><i/><i/><i/><i/></div>
    <span>{action}</span>
  </div>;
}
