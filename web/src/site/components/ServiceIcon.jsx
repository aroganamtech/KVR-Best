import Icon from './Icon';
import SmartImg from './SmartImg';

// Line-icon tile (used as a fallback when a service photo fails to load). Uses an image only if the service defines one.
export default function ServiceIcon({ service, tone = '' }) {
  return (
    <div className={`icon-tile icon-tile--img ${tone}`}>
      {service.img
        ? <SmartImg src={service.img} alt="" loading="lazy" width="64" height="64" fallback={<Icon name={service.icon} size={26} />} />
        : <Icon name={service.icon} size={26} />}
    </div>
  );
}
