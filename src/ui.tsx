import type { ButtonHTMLAttributes, ReactNode } from 'react';

const paths = {
  home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  folder:'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  users:'M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-14a3 3 0 0 1 0 6m4 8v-2a4 4 0 0 0-3-4',
  board:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16m6-16v16M6 8v4m6-4v7m6-7v3',
  book:'M4 19V6a2 2 0 0 1 2-2h13v16H6a2 2 0 0 1 0-4h13M8 8h7m-7 4h5',
  plus:'M12 5v14M5 12h14',
  key:'M12 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm-1-3 8-8 3 3-3 3-2-2m-2 4-2-2',
  crown:'m3 6 3 11h12l3-11-5 4-4-6-4 6-5-4zm3 14h12',
  download:'M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4',
  chat:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 3v-4a2 2 0 0 1-1-2V6a2 2 0 0 1 2-2zm2 5h10M7 13h7',
  copy:'M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm6 0V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2',
  chart:'M4 4v15h16M8 15v-4m5 4V8m5 7V5',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM7 3v4m10-4v4M3 10h18',
  chevron:'m9 6 6 6-6 6',
  exit:'M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m3-12 4 4-4 4m-5-4h12',
  settings:'M4 7h3m4 0h9M4 17h9m4 0h3M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  close:'m6 6 12 12M6 18 18 6',
  edit:'m4 16 11-11 4 4L8 20H4zm9-9 4 4'
};
export type IconName = keyof typeof paths;

export function Icon({name}: {name: IconName}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}
export function Brand() {
  return <div className="brand"><img className="brand-logo" src={new URL('../icons/Team_balance.png', import.meta.url).href} alt="" width="34" height="34" />TeamBalance</div>;
}
export function Button({children, icon, variant, className, type='button', ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {icon?: IconName; variant?: 'primary' | 'text' | 'icon'}) {
  const style = variant === 'text' ? 'text-btn' : variant === 'icon' ? 'icon-button' : variant === 'primary' ? 'btn primary' : 'btn';
  return <button {...props} type={type} className={className ? style + ' ' + className : style}>{icon && <Icon name={icon} />}{children}</button>;
}
export function Avatar({name, index=0,image}: {name: string; index?: number; image?: string}) {
  return <span className="avatar" data-color={index % 3} title={name}>{image ? <img src={image} alt="" /> : name[0] || '?'}</span>;
}
export function Progress({value}: {value: number}) {
  return <div className="progress"><span className="track" role="progressbar" aria-label="진행률" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,value)}><span style={{width: Math.min(100,value) + '%'}} /></span><b>{value}%</b></div>;
}
export function PanelHead({title, description, actions}: {title: string; description?: string; actions?: ReactNode}) {
  return <div className="panel-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{actions}</div>;
}
export function Field({label, children}: {label: string; children: ReactNode}) {
  return <label className="field">{label}{children}</label>;
}
