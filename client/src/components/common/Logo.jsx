import { Droplets } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Logo({ dark = false, to = '/', size = 'md' }) {
  const iconBox = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <div
        className={`${iconBox} bg-navy-900 flex items-center justify-center shadow-sm ring-1 ring-teal-500/30 transition-transform duration-150 group-hover:scale-105`}
      >
        <Droplets className={`${iconSize} text-teal-400`} />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-display font-bold tracking-tight ${
            dark ? 'text-white' : 'text-navy-900'
          }`}
        >
          Campus<span className="text-teal-600">Care</span>
        </span>
        <span
          className={`text-[10px] font-medium tracking-wider uppercase mt-0.5 ${
            dark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          Water Care Portal
        </span>
      </div>
    </Link>
  );
}
