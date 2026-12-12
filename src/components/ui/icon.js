/* Figma exports are kept unmodified. Their intrinsic SVG dimensions are preserved. */
export function Icon({ name, size = 16, className = '', themed = !name.includes('-') }) {
  return <span className={`icon-slot ${className}`} style={{ '--icon-size': `${size}px` }} aria-hidden="true">
    <img src={`/figma/${name}.svg`} alt="" className={themed ? 'icon-light' : ''} />
    {themed && <img src={`/figma/dark-${name}.svg`} alt="" className="icon-dark" />}
  </span>;
}

export function Brand() {
  return <span className="brand" aria-label="ObairGo"><Icon name="imgMark" size={36} /><span className="brand-name">Obair<span>Go</span></span></span>;
}

export function Button({ children, icon, variant = 'secondary', className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{icon && <Icon name={icon} />}{children}</button>;
}

// Shown on a job until it is first opened (D112).
export function NewBadge() { return <span className="new-badge">New</span>; }

export function StageBadge({ stage }) {
  const names = { Saved: 'imgDot', Applied: 'imgDot1', Interview: 'imgDot2', Offer: 'imgDot3', Rejected: 'imgDot4' };
  return <span className={`stage-badge stage-${stage.toLowerCase()}`}><Icon name={names[stage]} size={6} />{stage}</span>;
}
