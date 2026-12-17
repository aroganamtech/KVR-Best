import { MessageCircle } from 'lucide-react';
import { WHATSAPP } from '../data/site';

export default function WhatsAppFab() {
  if (!WHATSAPP) return null;
  const href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Hello KVR Best, I would like to know more about your facility management services.')}`;
  return (
    <a className="fab-wa" href={href} target="_blank" rel="noopener noreferrer" aria-label="Chat with KVR Best on WhatsApp">
      <MessageCircle size={22} /> <span>WhatsApp us</span>
    </a>
  );
}
