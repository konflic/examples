const palette={
    grass:['#a4bf7c','#b69265','#977354'],yard:['#cab897','#ad916b','#8e765d'],clay:['#c58a65','#ab7353','#935f49'],
    sand:['#e4c78c','#c3a370','#aa885c'],soil:['#a77752','#91674b','#79533e'],water:['#72bbc2','#59999f','#478589'],
    gravel:['#a9b5b4','#8d999a','#76888b'],'loose-gravel':['#b3bcb5','#969f99','#7d8988'],
    road:['#7e9193','#718687','#5d7275'],bedrock:['#9caaa8','#84918e','#738383'],
    pine:['#629479','#537d66','#466c56'],leaf:['#83a567','#729156','#607a50'],wood:['#c69661','#a8794e','#906447'],
    steel:['#566971','#455862','#344853'],tire:['#424c50','#384046','#2b363d'],hub:['#d4c7a6','#a99e84','#95876f'],
    glass:['#a5d5cd','#6fadb0','#599499'],cream:['#fff0c8','#dbcba7','#bca986'],roof:['#c87159','#a9584b','#904c43'],
    loader:['#f2ba55','#d99c3e','#b98636'],tipper:['#75ae91','#598f77','#477b64'],excavator:['#edb445','#d19537','#ae7930'],
    dozer:['#ec9660','#ce744a','#ad623c'],roller:['#88b6b3','#699c9b','#578584'],mixer:['#e0c685','#b9a371','#a68d61'],
    crane:['#e48b71','#c67357','#ab604e'],coral:['#df8468','#c16c54','#ac584b']
};
export const C=k=>palette[k]||palette.cream;
export const chip=(v,x,y,z,w,l,h,k)=>v.box(x,y,z,w,l,h,C(k));
