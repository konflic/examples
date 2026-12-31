// Original practice portraits. Paths describe one half of each mechanical assembly.
const robotCrew = [
    ['Ember Fox', 'This scout hears lost hikers with two tall receivers and guides them out of the forest.', 'Orange armor with pointed ears and a white muzzle.', '#ff7832','#bc3020','#ffcc58'],
    ['Ice Fang', 'This icebreaker uses two long tusks to open passages for ships in the frozen north.', 'Blue armor with two long silver tusks.', '#2896ff','#3345bd','#63faff'],
    ['Volt Stag', 'This mountain ranger catches lightning in its branching antlers to charge remote shelters.', 'Golden armor and branching antlers.', '#ffbf24','#d46111','#75fffc'],
    ['Jade Wing', 'This glider spreads its feathered wings to deliver seeds high above the rainforest.', 'Green wing blades and a pointed gold beak.', '#18d3a6','#087473','#ffcd48'],
    ['Moon Hare', 'This lunar courier tunes its long ears to signals from faraway space stations.', 'Pink helmet with two long upright ears.', '#ff80bf','#b22f75','#ffdd75'],
    ['Night Owl', 'This night watch robot can spot tiny movements with its round telescopic eyes.', 'Purple armor around two round lenses.', '#9564fc','#5631a6','#ffc930'],
    ['Steel Bull', 'This heavy lifter uses curved horns to clear broken beams from building sites.', 'Silver armor and sweeping horns.', '#b1c6d9','#536b91','#ff6248'],
    ['Reef Fin', 'This underwater explorer steers through narrow coral tunnels with its bright dorsal fin.', 'Turquoise armor with a tall center fin and silver gills.', '#12c6e7','#1762a9','#fdff75'],
    ['Rust Ram', 'This tunnel builder breaks rock with the coiled shock absorbers on its helmet.', 'Red armor with round curled horns.', '#fe4655','#a51e47','#ffd166'],
    ['Sun Lion', 'This solar guardian opens a ring of golden panels to collect sunlight for the city.', 'A golden mane of pointed solar panels.', '#ff9c14','#cc4317','#80fbff']
];

function robotPortrait(index) {
    const [,,,paint,shade,light] = robotCrew[index];
    const ink = '#101937', steel = '#34436a', white = '#f6f7ff', grey = '#92aed0';
    const p = (d,fill,w=4) => `<path d="${d}Z" fill="${fill}" stroke-width="${w}"/>`;
    const c = (x,y,r,fill,w=4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke-width="${w}"/>`;
    const mirror = part => part + '<g transform="scale(-1 1)">'+part+'</g>';
    const crest = [
        p('M56 150L157 46 145 185 92 218',paint,7)+p('M85 148L145 77 127 172',ink)+p('M99 143L135 96 119 167',light,0),
        p('M65 154L98 72 147 133 129 205',steel,7)+p('M99 98L136 139 133 157 91 135',white),
        p('M58 156L76 116 71 52 98 102 129 96 145 36 151 105 130 127 98 128 79 183',white,7)+p('M77 128L134 107 148 80 144 108 124 122 90 132 74 163',grey,0),
        [0,1,2].map(n=>`<g transform="rotate(${n*19} 88 196)">`+p('M60 181L168 60 162 122 119 194',n===1?white:paint,6)+p('M76 183L159 90 141 143',shade,0)+'</g>').join(''),
        p('M25 151L42 45 67 16 81 29 82 90 62 151',paint,6)+p('M43 136L57 52 70 40 70 88 55 131',ink)+p('M49 120L65 56 64 84',light,0),
        p('M55 159L89 109 155 94 128 193',paint,6)+p('M78 147L141 107 113 169',shade,0),
        p('M89 133L145 126 197 61 184 130 149 170 93 183',white,7)+p('M110 156L169 132 190 90 181 127 146 166 111 172',grey,0),
        p('M31 149L-6 28 41 61 81 154',paint,6)+p('M29 135L4 48 32 68 60 135',shade,0),
        c(113,169,74,white,7)+c(116,173,54,grey)+c(127,179,39,steel)+p('M116 185L138 147 164 167 148 210 119 233',white),
        [0,1,2,3,4].map(n=>`<g transform="rotate(${n*29-16} 0 196)">`+p('M-28 139L28 21 62 114 55 161',n%2?paint:light,6)+p('M28 34L31 130 58 110',shade,0)+'</g>').join('')
    ][index];
    const face = index === 5 ?
        c(46,195,53,ink)+c(46,195,43,light)+c(46,195,30,steel)+c(46,195,19,ink)+c(36,184,9,white,0) :
        p('M9 199L87 171 72 206 29 219',light,5)+p('M26 200L75 182 65 193 30 207',white,0);
    const sides = crest +
        p('M40 166L98 150 132 180 119 245 75 279 39 256',ink,6)+
        c(97,208,34,steel)+c(97,208,23,grey)+c(97,208,14,ink)+c(97,208,8,light,0)+
        p('M-1 116L52 114 101 159 88 231 55 279 0 304',steel,6)+
        p('M-1 151L83 158 78 222 42 248 -1 239',ink,0)+
        p('M0 102L52 110 84 128 98 166 60 158 0 188',paint,6)+
        p('M-2 104L51 113 78 128 32 125 0 144',white,0)+
        p('M0 168L62 145 93 160 58 156 0 185',shade,0)+
        p('M52 231L96 208 87 259 36 293 26 269',paint,6)+
        p('M45 269L85 232 80 253 41 281',shade,0)+face+
        (index===1?p('M51 249L81 234 76 289 44 329 55 279',white,5):'')+
        (index===7?[0,1,2].map(i=>p(`M${51+i*10} ${247-i*6}l3 15 4 -19`,white,1)).join(''):'');
    const legs = c(73,610,68,ink)+
        p('M23 608L128 593 170 759 56 783',steel,9)+
        p('M37 626L109 626 118 677 58 706',grey,6)+
        p('M50 713L130 678 170 699 174 768 74 789',white,8)+
        p('M57 749L138 702 186 734 209 918 49 919',paint,10)+
        p('M145 718L180 740 201 889 155 868',shade,0)+
        p('M72 777L132 736 119 766 71 801',white,0)+
        p('M95 841L167 797 160 822 93 859',ink)+
        p('M69 884L135 861 229 905 234 963 49 963 44 921',steel,10)+
        p('M107 897L153 880 225 911 224 937 92 936',white,5)+
        p('M47 936H233V964H47',ink)+p('M85 947H137V953H85',light,0);
    const arms = p('M142 379L238 380 280 548 197 570',steel,10)+
        c(241,532,55,ink)+c(241,532,37,grey)+
        p('M189 628L283 626 301 695 278 734 202 737 173 696',steel,10)+
        [0,1,2].map(n=>p('M'+(203+n*27)+' 688l24 -5 5 41 -24 3',grey,5)).join('')+
        p('M166 573L205 525 290 504 323 621 300 671 200 686',paint,9)+
        p('M294 534L317 619 296 665 207 680 201 659 287 634',shade,0)+
        p('M177 576L209 534 273 515 251 542',white,0)+
        p('M212 586L273 561 282 596 218 619',ink)+p('M227 593L266 578 267 588 230 605',light,0);
    const shoulder = p('M22 341L117 286 202 303 263 430 168 440 118 550 0 562',ink,8)+
        p('M68 361L119 290 195 274 230 307 280 426 161 435',paint,7)+
        p('M119 290L195 274 222 304 180 295 102 322',white,0)+
        p('M107 369L182 332 207 331 249 405 159 422',shade,0)+
        p('M144 347L209 327 217 343 152 366',ink)+p('M164 351L206 338 209 342 168 357',light,0)+
        p('M162 427L230 403 255 465 175 483 134 452',steel,6)+
        p('M0 356L100 308 178 384 125 518 0 534',steel,7)+
        p('M0 391L113 337 158 386 91 455 0 474',paint,6)+
        p('M0 395L111 341 134 365 97 359 0 410',white,0)+
        p('M0 426L145 379 89 450 0 468',shade,0)+
        p('M31 448L135 407 95 473 36 496',ink)+p('M45 460L108 430 99 448 40 474',light,0);
    const beak = [3,5].includes(index);
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-365 -10 730 1020">
        <ellipse cx="0" cy="961" rx="310" ry="33" fill="#113866" opacity=".3"/>
        <g stroke="${ink}" stroke-linejoin="round">
        ${mirror(legs+arms)}
        ${p('M-108 495H108L151 603 0 670 -151 603',steel,10)}
        ${mirror(p('M0 563L132 544 154 612 77 643 0 628',paint,8)+p('M0 609L148 576 150 608 0 634',shade,0))}
        ${p('M-57 562H57L40 633 0 656 -40 633',ink)+p('M-32 589H32L0 629',light,1)}
        ${mirror(shoulder)}
        ${c(0,431,48,steel,7)+c(0,431,37,ink)+c(0,431,27,light)+c(-6,424,14,white,0)}
        ${p('M-69 271H69L61 329 0 372 -61 329',ink)}
        ${[0,1,2].map(i=>p('M-48 '+(290+i*16)+'l48 19 48 -19v10l-48 18 -48 -18',steel,1)).join('')}
        <g transform="rotate(-6 0 270)">
        ${mirror(sides)}
        ${p('M-27 104L0 90 27 104 15 152 0 168 -15 152',shade,5)}
        ${p('M-17 108L0 100 17 108 0 139',light,3)}
        ${p('M-53 251L0 213 53 251 33 293 0 312 -33 293',beak?'#ffbf2c':white,6)}
        ${p('M0 218L48 253 30 290 0 306',beak?'#f67319':grey,0)}
        ${beak?'':p('M-24 247H24L12 262H-12',ink)+mirror(p('M0 283L24 268 21 280 0 292',steel,1))}
        </g></g></svg>`);
}
