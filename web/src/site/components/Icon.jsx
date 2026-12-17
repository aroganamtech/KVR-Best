import {
  Store, Building2, Factory, Construction, SprayCan, Wrench, Coffee, UserRound, Stethoscope, Bug, Layers,
  Sparkles, Armchair, Trees, BedDouble, ConciergeBell, ClipboardList, Wallet, Cpu, Workflow,
  Linkedin, Facebook, Instagram, Youtube, Twitter, Users, Truck, ShieldCheck,
} from 'lucide-react';

const MAP = {
  Store, Building2, Factory, Construction, SprayCan, Wrench, Coffee, UserRound, Stethoscope, Bug, Layers,
  Sparkles, Armchair, Trees, BedDouble, ConciergeBell, ClipboardList, Wallet, Cpu, Workflow,
  Users, Truck, ShieldCheck,
  linkedin: Linkedin, facebook: Facebook, instagram: Instagram, youtube: Youtube, x: Twitter,
};

export default function Icon({ name, size = 24, ...rest }) {
  const C = MAP[name] || Sparkles;
  return <C size={size} aria-hidden="true" {...rest} />;
}
