import React from 'react';
import {
  BatteryCharging,
  Camera,
  Cpu,
  Droplets,
  PlugZap,
  ShieldCheck,
  Smartphone,
  Terminal,
  Volume2,
  Wifi,
} from 'lucide-react';
import type { RepairServiceItem } from '../shared/types';

export function ServiceGlyph({
  iconKey,
  className = 'w-5 h-5',
}: {
  iconKey: RepairServiceItem['iconKey'];
  className?: string;
}) {
  switch (iconKey) {
    case 'screen':
      return <Smartphone className={className} strokeWidth={1.75} />;
    case 'battery':
      return <BatteryCharging className={className} strokeWidth={1.75} />;
    case 'charging':
      return <PlugZap className={className} strokeWidth={1.75} />;
    case 'water':
      return <Droplets className={className} strokeWidth={1.75} />;
    case 'motherboard':
      return <Cpu className={className} strokeWidth={1.75} />;
    case 'audio':
      return <Volume2 className={className} strokeWidth={1.75} />;
    case 'camera':
      return <Camera className={className} strokeWidth={1.75} />;
    case 'software':
      return <Terminal className={className} strokeWidth={1.75} />;
    case 'network':
      return <Wifi className={className} strokeWidth={1.75} />;
    case 'diagnosis':
    default:
      return <ShieldCheck className={className} strokeWidth={1.75} />;
  }
}
