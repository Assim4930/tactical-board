{{-- Decorative, static illustration of a tactical board sketched on paper (landing + auth pages). --}}
<svg viewBox="-6 -6 80 117" class="h-full w-full" aria-hidden="true">
    <defs>
        <filter id="hero-rough" x="-3%" y="-3%" width="106%" height="106%">
            <feTurbulence type="fractalNoise" baseFrequency="0.35" numOctaves="2" seed="4"/>
            <feDisplacementMap in="SourceGraphic" scale="0.35"/>
        </filter>
        <pattern id="hero-hatch" width="1.4" height="1.4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
            <line x1="0" y1="0" x2="0" y2="1.4" stroke="#c2412d" stroke-width=".22" opacity=".45"/>
        </pattern>
    </defs>
    <g fill="none" stroke="#5f6573" stroke-width=".26" stroke-linecap="round" filter="url(#hero-rough)">
        <rect x="0" y="0" width="68" height="105"/>
        <path d="M0 52.5h68"/>
        <circle cx="34" cy="52.5" r="9.15"/>
        <rect x="13.84" y="0" width="40.32" height="16.5"/><rect x="24.84" y="0" width="18.32" height="5.5"/>
        <rect x="13.84" y="88.5" width="40.32" height="16.5"/><rect x="24.84" y="99.5" width="18.32" height="5.5"/>
        <path d="M26.7 16.5 A9.15 9.15 0 0 0 41.3 16.5"/><path d="M26.7 88.5 A9.15 9.15 0 0 1 41.3 88.5"/>
    </g>
    <path d="M23 17.5 Q34 15 45 17.5 Q46.5 24 45 30.5 Q34 33 23 30.5 Q21.5 24 23 17.5Z" fill="url(#hero-hatch)" stroke="#c2412d" stroke-width=".26" stroke-dasharray="1 .8" filter="url(#hero-rough)"/>
    <g fill="none" stroke-linecap="round" filter="url(#hero-rough)">
        <path d="M14 70 Q20 56 30 46" stroke="#1f2a44" stroke-width=".38"/>
        <path d="M52 66 Q 60 40 46 26" stroke="#1f2a44" stroke-width=".34" stroke-dasharray="1.2 .9"/>
        <path d="M8 40 Q34 37 60 40" stroke="#c2412d" stroke-width=".45"/>
    </g>
    <path d="M30 46 l-.6 2.3 -1.6 -1.3z" fill="#1f2a44"/><path d="M46 26 l2.2 .7 -1.5 1.5z" fill="#1f2a44"/>
    @foreach ([[34,98,'#b7791f',1],[14,84,'#1f2a44',3],[27,87,'#1f2a44',5],[41,87,'#1f2a44',4],[54,84,'#1f2a44',2],[34,74,'#1f2a44',6],[22,66,'#1f2a44',8],[46,66,'#1f2a44',10],[14,70,'#1f2a44',11],[34,58,'#1f2a44',9],[52,66,'#1f2a44',7]] as [$x, $y, $c, $n])
        <circle cx="{{ $x + .12 }}" cy="{{ $y + .25 }}" r="1.7" fill="rgba(60,45,20,.16)"/>
        <circle cx="{{ $x }}" cy="{{ $y }}" r="1.7" fill="{{ $c }}" stroke="#fbf8f1" stroke-width=".2"/>
        <text x="{{ $x }}" y="{{ $y + .55 }}" font-size="1.5" font-weight="600" text-anchor="middle" fill="#fbf8f1" font-family="'Instrument Sans', sans-serif">{{ $n }}</text>
    @endforeach
    @foreach ([[34,6],[20,24],[30,26],[40,26],[50,24],[16,40],[28,40],[40,40],[52,40],[30,48],[40,50]] as [$x, $y])
        <circle cx="{{ $x }}" cy="{{ $y }}" r="1.5" fill="#fbf8f1" stroke="#c2412d" stroke-width=".34"/>
    @endforeach
    <circle cx="30" cy="46" r=".75" fill="#fff" stroke="#1f2a44" stroke-width=".16"/>
    <text x="6" y="34.5" font-size="2.6" fill="#c2412d" font-family="Caveat, cursive" transform="rotate(-4 6 34.5)">space here!</text>
</svg>
