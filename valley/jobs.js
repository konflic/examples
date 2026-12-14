// Coordinates are site squares. A stage can offer several work fronts at once.
const row=(x,y,n)=>Array.from({length:n},(_,i)=>[x+i,y]);
const column=(x,y,n)=>Array.from({length:n},(_,i)=>[x,y+i]);
const work=(op,cells,material,finish)=>({op,cells,material,finish});
const stage=(title,...tasks)=>({title,tasks});
const dig=(cells,material='soil')=>work('dig',cells,material,'trench');
const pour=cells=>work('pour',cells,'concrete','footing');
const install=(cells,part)=>work('lift',cells,part,part);
const delivery=(cells,material='gravel')=>work('tip',cells,material);
const grade=(cells,material='gravel')=>work('grade',cells,material);
const roll=cells=>work('roll',cells,'gravel','road');
const plant=cells=>work('plant',cells,'topsoil','garden');
const road=cells=>[stage('Haul gravel to the stakes',delivery(cells)),stage('Spread the gravel',grade(cells)),stage('Roll the surface firm',roll(cells))];
const house=(cells,roof='roof')=>[stage('Pour the foundations',pour(cells)),stage('Raise the wall panels',install(cells,'wall')),stage('Fit the roof',install(cells,roof))];
const job=(id,title,brief,land,stages,extra={})=>({id,title,brief,land,stages,width:22,height:16,...extra});

const drive=[...row(7,6,6),...column(12,7,2),...row(13,8,5),...column(17,9,2),...row(18,10,3)], banks=[[7,5],[10,5]], span=row(8,5,2);
const driveway=job('driveway','Gravel driveway','Build an 18-section lane from the yard, around the orchard, to the farm gate.','orchard',road(drive),{
    visitor:'van',route:[[6,6],...drive,[21,10]],landmark:[21,9],width:26
});
const footbridge=job('footbridge','Creek footbridge','Connect the picnic meadow to the trail across Alder Creek.','creek',[
    stage('Dig a footing on each bank',dig(banks)),stage('Pour the two footings',pour(banks)),
    stage('Swing the timber beams across',install(span,'beam')),stage('Lay the walking deck',install(span,'deck'))
],{visitor:'walker',route:row(6,5,7)});

const bed=row(8,5,2),wall=row(8,5,3),shed=[[9,5]],cut=row(8,3,2),fill=row(8,5,2);
const drain=column(9,4,3),retaining=row(8,5,3),library=row(8,5,3);
const quarry=row(8,5,18),boardwalk=[[8,4],[9,4],[9,5],[9,6],[10,6]];
const terrace=[[9,3],[12,3]],plots=[[9,6],[12,6]],bays=row(9,5,3);
const channel=column(10,3,5),squareHall=row(12,4,2),squarePath=row(8,7,4);
const practice = row(7,6,3), washout = row(8,5,2), schoolRoad = row(8,6,6), pier = row(10,8,4);
export const jobs=[
    job('practice','First driveway','Load three scoops into the tipper. Spread and roll a short practice lane.','orchard',road(practice),{
        chapter:'Learn the yard',visitor:'van',route:row(6,6,5)
    }),footbridge,
    job('garden','Garden bed','Save the meadow topsoil, then use it to plant the cottage garden.','orchard',[
        stage('Lift the two squares of topsoil',dig(bed,'topsoil')),stage('Plant the garden with the saved soil',plant(bed))
    ],{visitor:'gardener',route:row(6,6,5)}),
    job('wall','Garden wall','Build a low stone wall around the kitchen garden.','garden',[
        stage('Cut the strip footings',dig(wall)),stage('Fill the forms',pour(wall)),stage('Set the capstones',install(wall,'stonewall'))
    ],{visitor:'gardener',route:row(7,6,6)}),
    job('shed','Tool shed','Give the orchard tools a dry home.','orchard',[
        ...road(shed),stage('Stand the timber frame',install(shed,'frame')),stage('Lift the tin roof',install(shed,'tinroof'))
    ],{visitor:'van',route:row(6,6,6)}),
    job('cottage','Hillside cottage','Cut the upper terrace and use its soil to level a cottage plot.','hills',[
        stage('Cut the high terrace',dig(cut)),stage('Move the excavated soil downhill',delivery(fill,'soil')),
        stage('Level the cottage pad',grade(fill,'soil')),...house(fill)
    ],{chapter:'Build the neighborhood',high:cut,low:fill,visitor:'family',route:row(6,6,6)}),
    job('drain','Drain crossing','Run a pipe below the lane so rainwater can reach the pond.','pond',[
        stage('Dig a drainage trench',dig(drain)),stage('Lower the pipe sections',install(drain,'pipe')),...road(drain)
    ],{visitor:'van',route:column(9,2,7)}),
    job('retaining','Retaining wall','Shore up the slope and backfill the terrace behind it.','hills',[
        stage('Excavate the wall base',dig(retaining)),stage('Seat the heavy stone blocks',install(retaining,'stonewall')),
        stage('Backfill behind the wall',delivery(row(8,4,3),'soil')),stage('Level the new terrace',grade(row(8,4,3),'soil'))
    ],{visitor:'walker',route:row(6,4,8)}),
    job('library','Village library','Build a reading room with a long roof and a glazed entrance.','village',[
        stage('Prepare the library plot',dig(library)),stage('Pour the floor slab',pour(library)),
        stage('Install the floor sections',install(library,'floor')),stage('Lift glazed wall panels',install(library,'glasswall')),
        stage('Join the roof trusses',install(library,'libraryroof'))
    ],{visitor:'family',route:row(6,6,7)}),
    {...driveway,chapter:'Cross the valley'},
    job('quarry','Quarry road','Break the boulders and use their stone to build the quarry road.','quarry',[
        stage('Break the bedrock into gravel',work('break',quarry,'gravel')),stage('Grade the crushed stone',grade(quarry)),stage('Compact the haul road',roll(quarry))
    ],{visitor:'lorry',route:[[6,5],[7,5],...quarry,[26,5]],rocks:quarry,width:28}),
    job('farmbridge','Farm bridge','Give the loaded farm truck a crossing above the muddy ford.','creek',[
        stage('Improve the muddy ford',delivery([[8,9],[9,9]])),stage('Firm up the ford',grade([[8,9],[9,9]])),
        stage('Excavate both abutments',dig(banks)),stage('Pour the abutments',pour(banks)),
        stage('Lift the steel girders',install(span,'girder')),stage('Fit the road deck',install(span,'roaddeck')),
        stage('Finish the approaches',delivery(banks)),stage('Spread the approaches',grade(banks)),stage('Roll the approaches',roll(banks))
    ],{visitor:'lorry',route:row(5,5,9),width:25}),
    job('wetland','Wetland boardwalk','Build a raised path from the bank and leave the reed beds untouched.','wetland',[
        stage('Set the timber piles',install(boardwalk,'pile')),stage('Extend the boardwalk',install(boardwalk,'deck'))
    ],{visitor:'walker',route:[[7,4],...boardwalk,[11,6]],width:24}),
    job('terraces','Terraced houses','Share the excavated hillside between two neighboring homes.','hills',[
        stage('Cut both upper plots',dig(terrace)),stage('Carry the fill to the lower plots',delivery(plots,'soil')),
        stage('Grade the terraces',grade(plots,'soil')),...house(plots)
    ],{high:terrace,low:plots,width:26,height:18,visitor:'family',route:row(7,7,8),chapter:'Run a larger site'}),
    job('fire','Fire station','Build the garage bays and a firm turning apron for the engine.','village',[
        stage('Prepare the bays and apron',pour(bays),delivery(row(9,7,3))),
        stage('Build the garage bays',install(bays,'bay')),stage('Lift the station roof',install(bays,'fireroof')),
        stage('Spread the apron',grade(row(9,7,3))),stage('Roll the turning apron',roll(row(9,7,3)))
    ],{width:26,height:18,visitor:'firetruck',route:row(7,7,8)}),
    job('flood','Flood channel','Reconnect the stream beneath the service road, then open the inlet.','channel',[
        stage('Dig the new stream bed',dig(channel)),stage('Fit the road culvert',install([[10,5]],'pipe')),
        stage('Cover the pipe with gravel',delivery([[10,5]])),stage('Grade the crossing',grade([[10,5]])),
        stage('Roll the crossing',roll([[10,5]])),stage('Break through the inlet bank',work('open',[[10,2]],'water'))
    ],{width:26,height:18,watercourse:[[10,1],[10,2],...channel,[10,8]],visitor:'water',route:column(10,1,8)}),
    job('washout','After the storm','Replace the missing bridge deck and repair the washed-out approach.','creek',[
        stage('Set the replacement girders',install(washout,'girder')),
        stage('Reconnect the banks',install(washout,'roaddeck')),
        ...road(row(10,5,3))
    ],{chapter:'Valley services',visitor:'lorry',route:row(6,5,8)}),
    job('pier','Harbor landing','Build a timber pier out over the pond and a shelter on shore.','pond',[
        stage('Drive piles into the lake bed',install(pier,'pile')),
        stage('Lay the pier deck',install(pier,'deck')),
        stage('Pour the shelter base',pour([[9,7]])),
        stage('Raise the shelter frame',install([[9,7]],'frame')),
        stage('Cover the shelter',install([[9,7]],'tinroof'))
    ],{visitor:'walker',route:row(7,8,7)}),
    job('school','School bus route','Clear fallen rocks and reopen the school road before the morning run.','village',[
        stage('Break the rocks into gravel',work('break',schoolRoad,'gravel')),
        stage('Spread the gravel',grade(schoolRoad)),
        stage('Pack the road',roll(schoolRoad)),
        stage('Plant the bus stop garden',plant([[12,5],[13,5]]))
    ],{rocks:schoolRoad,soilStock:2,visitor:'bus',route:row(6,6,10)}),
    job('square','Village square','Build the town hall, pave the square, and choose two flower beds.','village',[
        stage('Prepare the hall and the plaza',pour(squareHall),delivery(squarePath)),
        stage('Raise the hall and spread the path',install(squareHall,'glasswall'),grade(squarePath)),
        stage('Fit the roof and roll the plaza',install(squareHall,'hallroof'),roll(squarePath)),
        stage('Plant two beds of your choice',{...plant([[8,5],[10,5],[12,8],[14,7]]),count:2})
    ],{width:30,height:20,visitor:'family',route:row(6,7,9),soilStock:2})
];

export const openingDays={
    practice:'Your first lane is ready. The orchard crew is taking a test drive.',
    washout:'The first supply truck has crossed the repaired bridge.',
    pier:'The landing is open for a walk over the pond.',
    school:'The school bus can reach the village again.',
    driveway:'The orchard van can reach the farm.',footbridge:'The picnic trail is open across Alder Creek.',
    garden:'The gardener is planting the cottage beds.',wall:'The kitchen garden has a sheltered boundary.',
    shed:'The orchard crew has moved its tools into the shed.',cottage:'A family is moving into the hillside cottage.',
    drain:'The lane is open above the new drainage pipe.',retaining:'The new terrace is ready for its first walkers.',
    library:'The first readers have arrived at the village library.',quarry:'The stone truck is using the new haul road.',
    farmbridge:'The farm truck can bring produce across the creek.',wetland:'Walkers can explore the reeds from the boardwalk.',
    terraces:'Two families have moved into their new homes.',fire:'The fire engine is testing the new apron.',
    flood:'The stream is flowing under the service road.',square:'The village square is open to its first visitors.'
};
