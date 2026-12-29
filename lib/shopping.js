import {key,singular,toMetric,quantity,parse} from './ingredients.js';
// Turns recipe lines into things to buy. Known foods are listed below; a line that isn't clearly one of them keeps its
// own wording, because a long name is better than a wrong one.
//
// Each food: names it goes by | what to call it | how it is bought. Bought as: label, then how many grams, ml and
// pieces make one of that label. A label of "g" is sold by weight, and an empty label is sold singly.
// "Name = base/type" lets a plain line join a named one: onion joins White onion, sugar joins Caster sugar.
const foods={veg:`
spaghetti squash|Spaghetti squash|,1000,1000,1
acorn squash,delicata squash,kabocha squash,winter squash,squash,pumpkin|Squash|,900,1400,1
daikon,daikon radish|Mooli (daikon)|,400,600,1
radicchio|Radicchio|,250,900,1
escarole|Escarole|,400,1500,1
endive,belgian endive|Chicory|,130,300,1
frisee|Frisée|,200,900,1
collard green,mustard green,spring green,dandelion green|Spring greens|bag,250,1500,12
broccoli rabe|Tenderstem broccoli|pack,200,400,10
tomatillo|Tomatillos|g,1,1.7,.025
okra|Okra|pack,175,300,18
rhubarb,rhubarb stalk|Rhubarb|g,1,1.7,.012
apricot|Apricots|,40,60,1
fig|Figs|,45,60,1
kiwi|Kiwi|,75,100,1
kumquat|Kumquats|pack,200,300,15
clementine,tangerine|Clementine|,75,100,1
cantaloupe,cantaloupe melon|Cantaloupe melon|,1200,1500,1
honeydew melon,honeydew|Honeydew melon|,1500,1800,1
cranberry|Cranberries|pack,300,700,100
mixed berry,berry|Mixed berries|pack,300,480,40
pearl onion|Pearl onions|pack,250,400,20
jerusalem artichoke|Jerusalem artichokes|g,1,1.6,.02
artichoke,baby artichoke,globe artichoke|Artichoke|,150,300,1
ramp|Wild garlic|bunch,60,300,15
kaffir lime leaf,makrut lime leaf|Lime leaves|pack,10,60,15
curry leaf|Curry leaves|pack,15,90,40
chervil|Chervil|bunch,20,120,15
enoki mushroom|Enoki mushrooms|pack,100,300,1
chanterelle mushroom,chanterelle|Chanterelle mushrooms|g,1,3,.1
galangal|Galangal|piece,60,60,1
jicama|Jicama|,500,700,1
herb,tender herb,mixed herb leaf,mixed tender herb|Mixed fresh herbs|bunch,30,180,20
pea shoot|Pea shoots|bag,80,500,60
edamame,shelled edamame|Edamame|pack,250,400,1
yellow onion,brown onion,spanish onion|Yellow onion=onion|,150,240,1
white onion,sweet onion,vidalia onion,maui onion|White onion=onion|,150,240,1
onion,cooking onion|Onion=onion/|,150,240,1
red onion|Red onion=onion|,150,240,1
spring onion,spring onion green,spring onion top,salad onion|Spring onions|bunch,100,150,8
shallot|Shallot|,30,45,1
garlic,garlic clove,clove garlic,clove of garlic|Garlic|bulb,50,50,10
ginger,ginger root,root ginger,gingerroot|Ginger|piece,60,60,1
lemon|Lemon|,100,150,1
lime,key lime|Lime|,70,100,1
orange,navel orange,blood orange|Orange|,180,200,1
carrot|Carrot|,80,120,1
celery,celery stalk,celery rib,stalk celery,rib celery|Celery|head,450,900,8
potato,russet potato,yukon gold potato,yukon gold,idaho potato,baking potato,waxy potato,red potato,white potato,red skinned potato,boiling potato,gold potato|Potatoes|g,1,1.6,.0055
new potato,fingerling potato,baby potato,red bliss potato|New potatoes|g,1,1.6,.02
sweet potato,yam|Sweet potato|,250,350,1
tomato,plum tomato,roma tomato,beefsteak tomato,heirloom tomato,vine tomato|Tomato|,120,200,1
cherry tomato,grape tomato|Cherry tomatoes|pack,300,480,20
red pepper,red bell pepper,sweet red pepper|Red pepper=pepper|,170,230,1
roasted red pepper,roasted pepper,roasted red bell pepper,roasted bell pepper|Roasted red peppers|jar,300,350,4
green pepper,green bell pepper|Green pepper=pepper|,170,230,1
yellow pepper,yellow bell pepper|Yellow pepper=pepper|,170,230,1
orange pepper,orange bell pepper|Orange pepper=pepper|,170,230,1
bell pepper,sweet pepper|Pepper=pepper/|,170,230,1
red chilli,fresno chilli,fresno,red thai chilli,thai chilli,bird chilli,bird eye chilli,birds eye chilli,red jalapeno,long red chilli,holland chilli|Red chilli=chilli|,15,20,1
green chilli,serrano chilli,serrano,serrano pepper,green thai chilli,long green chilli|Green chilli=chilli|,15,20,1
chilli,hot chilli,chilli pepper|Chilli=chilli/|,15,20,1
jalapeno,jalapeno chilli,jalapeno pepper|Jalapeño|,20,25,1
habanero chilli,habanero,scotch bonnet,scotch bonnet chilli,scotch bonnet pepper|Scotch bonnet chilli|,12,15,1
poblano chilli,poblano,poblano pepper|Poblano chilli|,100,150,1
courgette,summer squash,yellow squash|Courgette|,200,250,1
aubergine,japanese aubergine,italian aubergine,asian aubergine,chinese aubergine|Aubergine|,350,900,1
cucumber,english cucumber,persian cucumber,kirby cucumber,hothouse cucumber,seedless cucumber|Cucumber|,350,500,1
avocado,hass avocado|Avocado|,150,230,1
broccoli,broccoli floret|Broccoli|,350,900,1
broccolini,tenderstem broccoli|Tenderstem broccoli|pack,200,400,10
cauliflower,cauliflower floret|Cauliflower|,600,1200,1
butternut squash|Butternut squash|,900,1400,1
red cabbage,purple cabbage|Red cabbage|,900,2000,1
savoy cabbage|Savoy cabbage=cabbage|,800,2000,1
cabbage,green cabbage,white cabbage|Cabbage=cabbage/|,900,2000,1
napa cabbage,chinese cabbage|Chinese leaf|,700,1800,1
bok choy,pak choi,baby bok choy|Pak choi|pack,250,700,2
kale,tuscan kale,curly kale,lacinato kale,cavolo nero|Kale|bag,200,1500,12
baby spinach|Baby spinach=spinach|bag,200,1200,120
spinach,spinach leaf|Spinach=spinach/|bag,200,1200,120
baby rocket|Rocket|bag,60,500,60
rocket|Rocket|bag,60,500,60
watercress|Watercress|bag,80,500,60
romaine,romaine lettuce,romaine heart,cos lettuce|Romaine lettuce=lettuce|,300,1400,1
iceberg lettuce|Iceberg lettuce=lettuce|,500,1800,1
little gem lettuce,little gem|Little gem lettuce=lettuce|,120,500,1
lettuce,lettuce leaf,butter lettuce,boston lettuce,bibb lettuce,green leaf lettuce,red leaf lettuce|Lettuce=lettuce/|,300,1400,1
mixed green,salad green,mixed salad green,mesclun,salad leaf,baby green|Salad leaves|bag,100,900,60
swiss chard,chard,rainbow chard|Swiss chard|bunch,200,1200,8
leek|Leek|,200,300,1
fennel,fennel bulb|Fennel|,250,400,1
asparagus,asparagus spear|Asparagus|bunch,250,400,12
green bean,french bean,haricot vert|Green beans|g,1,2,.15
sugar snap pea,sugar snap|Sugar snap peas|pack,160,300,40
mangetout,snow pea|Mangetout|pack,160,300,50
brussels sprout|Brussels sprouts|g,1,1.8,.05
beetroot,golden beetroot|Beetroot|,120,170,1
radish,red radish|Radishes|pack,200,300,15
parsnip|Parsnip|,120,180,1
turnip|Turnip|,120,180,1
swede|Swede|,600,900,1
celery root,celeriac|Celeriac|,600,900,1
chestnut mushroom,cremini mushroom,crimini mushroom,cremini,crimini,baby bella mushroom|Chestnut mushrooms=mushroom|g,1,3,.055
button mushroom,white mushroom,white button mushroom|Button mushrooms=mushroom|g,1,3,.055
shiitake mushroom,shiitake|Shiitake mushrooms=mushroom|g,1,3,.055
oyster mushroom|Oyster mushrooms=mushroom|g,1,3,.055
portobello mushroom,portobello|Portobello mushrooms=mushroom|,80,200,1
mushroom,mixed mushroom,wild mushroom|Mushrooms=mushroom/|g,1,3,.055
bean sprout,mung bean sprout|Bean sprouts|bag,300,900,300
ear corn,ears corn,ear of corn,corn on the cob,corn cob|Corn on the cob|,200,130,1
lemongrass,lemongrass stalk|Lemongrass|,20,30,1
coriander,coriander leaf,coriander sprig,coriander stem|Coriander|bunch,30,240,20
flat leaf parsley,italian parsley|Flat-leaf parsley=parsley|bunch,30,150,20
curly parsley|Curly parsley=parsley|bunch,30,150,20
parsley|Parsley=parsley/|bunch,30,150,20
mint,mint leaf|Mint|bunch,30,180,60
dill|Dill|bunch,20,120,15
chive|Chives|bunch,20,60,40
basil,basil leaf|Basil|pack,30,240,60
thai basil|Thai basil|pack,30,240,60
thyme,thyme sprig,thyme leaf|Thyme|pack,20,45,15
rosemary,rosemary sprig|Rosemary|pack,20,45,8
sage,sage leaf|Sage|pack,20,60,30
oregano,oregano leaf,marjoram|Oregano|pack,20,60,15
tarragon|Tarragon|pack,20,60,15
apple,granny smith apple,granny smith,gala apple,honeycrisp apple,fuji apple,golden delicious apple,pink lady apple|Apple|,170,200,1
pear,bosc pear,bartlett pear,anjou pear|Pear|,170,200,1
banana|Banana|,120,200,1
mango|Mango|,300,300,1
pineapple,pineapple chunk|Pineapple|,1000,1000,1
peach|Peach|,150,200,1
nectarine|Nectarine|,150,200,1
plum|Plum|,70,100,1
strawberry|Strawberries|g,1,1.6,.06
blueberry|Blueberries|pack,150,240,100
raspberry|Raspberries|pack,150,280,40
blackberry|Blackberries|pack,150,250,30
grape,red grape,green grape,seedless grape|Grapes|g,1,1.6,.2
cherry,sweet cherry|Cherries|g,1,1.6,.12
pomegranate seed,pomegranate,pomegranate aril|Pomegranate|,250,150,1
grapefruit|Grapefruit|,300,240,1
watermelon|Watermelon|,3000,4000,1
tofu,firm tofu,extra firm tofu,block tofu|Tofu|pack,280,480,1
silken tofu|Silken tofu|pack,300,320,1`,
meat:`
turkey,whole turkey|Turkey|,5500,0,1
turkey breast|Turkey breast|g,1,1.7,.001
cooked turkey,cooked turkey meat|Cooked turkey|g,1,1.7,0
turkey bacon|Turkey rashers|pack,200,300,10
beef|Beef|g,1,1.5,0
beef brisket,flat cut beef brisket,brisket|Beef brisket|g,1,0,0
beef tenderloin,center cut beef tenderloin,filet mignon,beef tenderloin steak|Beef fillet|g,1,0,.005
hanger steak,new york strip steak,strip steak|Steak|g,1,0,.004
beef shank|Beef shin|g,1,0,.002
oxtail|Oxtail|g,1,0,.004
leg lamb,leg of lamb|Leg of lamb|g,1,0,.0005
lamb shoulder|Lamb shoulder|g,1,0,.0006
lamb shank|Lamb shank|,400,0,1
lamb rib chop|Lamb chops|,100,0,1
lamb|Lamb|g,1,1.5,0
pork|Pork|g,1,1.5,0
baby back rib,rack baby back rib,racks baby back rib,baby back pork rib,racks baby back pork rib,pork sparerib|Pork ribs|g,1,0,.0011
veal mince|Veal mince|g,1,1,0
chicken liver|Chicken livers|g,1,1.1,.03
duck breast|Duck breast|,180,0,1
duck leg|Duck legs|,250,0,1
roasting chicken|Chicken|,1500,0,1
slab bacon,smoked bacon,applewood smoked bacon|Bacon|pack,250,300,12
andouille sausage|Smoked sausage|g,1,1.5,.01
breakfast sausage|Sausages|g,1,1.5,.02
hot dog|Hot dogs|pack,350,0,8
guanciale|Guanciale|g,1,1.5,0
mortadella|Mortadella|pack,100,150,8
deli ham,cooked ham,black forest ham,smoked ham|Ham|pack,150,200,6
lobster,live lobster|Lobster|,600,0,1
lobster tail|Lobster tails|,150,0,1
oyster|Oysters|,50,30,1
swordfish steak,swordfish|Swordfish steak|,170,0,1
king prawn|Prawns|g,1,1.7,.06
skin on chicken thigh,bone in chicken thigh|Chicken thighs, skin on=chicken thigh|,150,0,1
chicken thigh fillet,boneless chicken thigh,skinless chicken thigh|Chicken thigh fillets=chicken thigh|g,1,1.7,.01
chicken thigh|Chicken thighs=chicken thigh/|g,1,1.7,.008
skin on chicken breast,bone in chicken breast|Chicken breasts, skin on=chicken breast|,250,0,1
chicken breast,chicken breast half,chicken breast fillet,chicken cutlet,chicken tender,boneless chicken breast,skinless chicken breast|Chicken breasts=chicken breast/|g,1,1.7,.006
cooked chicken,shredded chicken,rotisserie chicken,roast chicken|Cooked chicken|g,1,1.7,.002
chicken drumstick|Chicken drumsticks|,110,0,1
chicken leg|Chicken legs|,250,0,1
chicken wing|Chicken wings|g,1,0,.01
chicken,whole chicken|Chicken|,1500,0,1
beef mince,ground sirloin,ground round,mince|Beef mince|g,1,1,0
pork mince|Pork mince|g,1,1,0
lamb mince|Lamb mince|g,1,1,0
turkey mince|Turkey mince|g,1,1,0
chicken mince|Chicken mince|g,1,1,0
short rib,beef short rib|Beef short ribs|g,1,0,.004
flank steak|Flank steak|g,1,0,.0015
skirt steak|Skirt steak|g,1,0,.0015
sirloin steak,sirloin|Sirloin steak|g,1,0,.0045
rib eye steak,ribeye steak,rib eye|Ribeye steak|g,1,0,.0035
beef stew meat,stewing beef,beef chuck,chuck roast,boneless beef chuck,beef chuck roast,stew meat|Braising beef|g,1,0,.0008
pork chop|Pork chops|,220,0,1
pork tenderloin|Pork fillet|g,1,0,.002
pork shoulder,boneless pork shoulder|Pork shoulder|g,1,0,.0005
pork loin|Pork loin|g,1,0,.0007
pork belly|Pork belly|g,1,0,.001
rack lamb,rack of lamb|Rack of lamb|,600,0,1
lamb chop|Lamb chops|,100,0,1
bacon,bacon slice,bacon strip,streaky bacon,bacon rasher|Bacon|pack,250,300,12
canadian bacon|Back bacon|pack,300,300,8
pancetta|Pancetta|pack,150,200,10
prosciutto,prosciutto di parma,parma ham|Prosciutto|pack,80,200,6
ham|Ham|pack,150,200,6
chorizo,chorizo sausage,spanish chorizo|Chorizo|g,1,1.5,.01
italian sausage,sweet italian sausage,hot italian sausage,sausage,pork sausage|Sausages|g,1,1.5,.012
salami|Salami|pack,100,150,15
pepperoni|Pepperoni|pack,80,150,25
salmon fillet,salmon|Salmon fillet|g,1,1.5,.007
cod fillet,cod|Cod fillet|g,1,1.5,.007
halibut fillet,halibut|Halibut fillet|g,1,1.5,.007
sea bass fillet,sea bass|Sea bass fillet|,100,0,1
tuna steak|Tuna steak|,150,0,1
smoked salmon|Smoked salmon|pack,100,150,6
prawn,jumbo prawn,tiger prawn,rock prawn|Prawns|g,1,1.7,.06
scallop,sea scallop|Scallops|g,1,1.7,.04
mussel|Mussels|g,1,1.7,.05
clam,littleneck clam|Clams|g,1,1.7,.04
squid,calamari|Squid|g,1,1.7,.01
crabmeat,lump crabmeat,crab meat|Crab meat|g,1,1.7,0`,
dairy:`
queso fresco,cotija cheese,cotija|Feta|pack,200,300,1
mexican cheese blend,mexican blend cheese,cheese blend,shredded cheese,cheese|Grated cheese|g,1,2.4,0
american cheese|Burger cheese slices|pack,200,400,10
manchego cheese,manchego|Manchego|g,1,2.2,.04
brie,brie cheese|Brie|g,1,1.3,0
asiago cheese,asiago|Asiago|g,1,2.4,0
smoked gouda cheese,smoked gouda|Smoked Gouda|g,1,2.2,.04
gouda,gouda cheese|Gouda|g,1,2.2,.04
burrata|Burrata|,125,150,1
low moisture mozzarella|Mozzarella|g,1,2.2,.008
ricotta salata|Ricotta salata|g,1,2.2,0
whipped cream,sweetened whipped cream,cream,whipped topping|Double cream|pot,300,600,1
mexican crema|Soured cream|pot,300,300,1
ghee,clarified butter|Ghee|jar,300,320,1
vegan butter|Vegan butter|pack,250,260,8
hard boiled egg,fried egg,poached egg,soft boiled egg,hard cooked egg|Eggs|,50,50,1
frozen puff pastry|Puff pastry|pack,320,0,1
pie crust,pastry dough,pie dough|Shortcrust pastry|pack,320,0,1
phyllo sheet,phyllo dough,phyllo,filo pastry|Filo pastry|pack,270,0,7
guacamole|Guacamole|pot,200,200,1
pico de gallo,tomato salsa|Fresh salsa|pot,200,200,1
coleslaw|Coleslaw|pot,300,400,1
ice cream|Ice cream|tub,500,1000,8
lard|Lard|pack,250,260,1
vegetable shortening,shortening,solid vegetable shortening|Vegetable shortening|pack,250,260,1
unsalted butter,sweet butter|Unsalted butter=butter|pack,250,260,8
salted butter|Salted butter=butter|pack,250,260,8
butter|Butter=butter/|pack,250,260,8
egg,whole egg,free range egg|Eggs|,50,50,1
whole milk|Whole milk=milk|pint,568,568,1
skimmed milk|Skimmed milk=milk|pint,568,568,1
semi skimmed milk,2 milk,reduced fat milk,low fat milk|Semi-skimmed milk=milk|pint,568,568,1
milk|Milk=milk/|pint,568,568,1
buttermilk|Buttermilk|pot,284,284,1
double cream,whipping cream|Double cream|pot,300,300,1
half and half,single cream,light cream,half half|Single cream|pot,300,300,1
sour cream,soured cream|Soured cream|pot,300,300,1
creme fraiche|Crème fraîche|pot,300,300,1
greek yogurt,greek style yogurt,plain greek yogurt,greek yoghurt,greek style yoghurt|Greek yogurt|pot,500,480,1
plain yogurt,yogurt,natural yogurt,yoghurt,plain yoghurt|Plain yogurt|pot,500,480,1
cream cheese,philadelphia cream cheese|Cream cheese|pack,200,200,1
parmesan,parmesan cheese,parmigiano reggiano,parmigiano reggiano cheese,parmigiano,reggiano|Parmesan|g,1,2.4,0
pecorino,pecorino romano,pecorino romano cheese,romano cheese,pecorino cheese|Pecorino|g,1,2.4,0
cheddar,cheddar cheese,mature cheddar,white cheddar,yellow cheddar,mature cheddar cheese|Cheddar|g,1,2.2,.04
mozzarella,mozzarella cheese,mozzarella ball|Mozzarella|g,1,2.2,.008
feta,feta cheese|Feta|pack,200,300,1
goat cheese,chevre,goats cheese,fresh goat cheese|Goat’s cheese|g,1,1.9,0
blue cheese|Blue cheese|g,1,1.9,0
gorgonzola,gorgonzola cheese|Gorgonzola|g,1,1.9,0
gruyere,gruyere cheese|Gruyère|g,1,2.2,.04
swiss cheese|Emmental|g,1,2.2,.04
ricotta,ricotta cheese,whole milk ricotta|Ricotta|pot,250,250,1
mascarpone,mascarpone cheese|Mascarpone|pot,250,250,1
cottage cheese|Cottage cheese|pot,300,300,1
provolone,provolone cheese|Provolone|g,1,2.2,.04
monterey jack,monterey jack cheese,pepper jack,pepper jack cheese|Monterey Jack|g,1,2.2,.04
fontina,fontina cheese|Fontina|g,1,2.2,.04
halloumi,halloumi cheese|Halloumi|pack,225,300,1
almond milk|Almond milk|carton,1000,1000,1
soy milk,soya milk|Soya milk|carton,1000,1000,1
oat milk|Oat milk|carton,1000,1000,1
puff pastry,puff pastry sheet|Puff pastry|pack,320,0,1
pizza dough|Pizza dough|pack,400,0,1
vanilla ice cream|Vanilla ice cream|tub,500,1000,8`,
other:`
gochujang|Gochujang|jar,200,170,1
nutritional yeast|Nutritional yeast|pack,100,350,0
dried porcini mushroom,dried shiitake mushroom,dried mushroom|Dried mushrooms|pack,30,250,20
dried ancho chilli,dried guajillo chilli,guajillo chilli,ancho chilli,dried pasilla chilli,dried chilli de arbol,chilli de arbol,dried red chilli,morita chilli,dried chilli|Dried chillies|pack,50,200,15
chipotle chilli|Chipotle chillies in adobo|tin,200,200,8
adobo sauce|Chipotle chillies in adobo|tin,200,200,8
sweetened condensed milk,condensed milk|Condensed milk|tin,397,300,1
evaporated milk|Evaporated milk|tin,410,390,1
pumpkin puree,canned pure pumpkin,pure pumpkin|Pumpkin purée|tin,425,420,1
ranch dressing|Ranch dressing|bottle,250,250,1
enchilada sauce|Enchilada sauce|jar,300,300,1
salsa verde,tomatillo salsa|Salsa verde|jar,200,200,1
alfredo sauce|Alfredo sauce|jar,350,350,1
gravy|Gravy|tub,500,500,1
cranberry sauce|Cranberry sauce|jar,200,180,1
applesauce,unsweetened applesauce|Apple sauce|jar,270,260,1
orange marmalade,marmalade|Marmalade|jar,340,260,1
raspberry jam,strawberry jam,apricot jam,apricot preserve,jam,seedless raspberry jam|Jam|jar,340,260,1
mango chutney|Mango chutney|jar,320,260,1
pickle,dill pickle,cornichon,gherkin|Gherkins|jar,340,400,20
pickled jalapeno|Pickled jalapeños|jar,200,240,40
pickled ginger|Pickled ginger|jar,190,190,1
sauerkraut|Sauerkraut|jar,500,600,1
artichoke heart,marinated artichoke heart|Artichoke hearts|jar,280,300,10
peperoncini,pepperoncini|Pickled chillies|jar,250,300,20
prepared horseradish,horseradish,prepared white horseradish|Horseradish|jar,185,180,1
anchovy paste|Anchovy paste|tube,60,55,1
clam juice|Fish stock|pack,500,500,1
tomato juice|Tomato juice|carton,1000,1000,1
pineapple juice|Pineapple juice|carton,1000,1000,1
apple cider,apple juice,unfiltered apple cider|Apple juice|carton,1000,1000,1
pomegranate juice|Pomegranate juice|carton,1000,1000,1
cranberry juice,cranberry juice cocktail|Cranberry juice|carton,1000,1000,1
grapefruit juice|Grapefruit juice|carton,1000,1000,1
coconut water|Coconut water|carton,1000,1000,1
club soda,soda water,sparkling water|Sparkling water|bottle,1000,1000,1
ginger beer|Ginger beer|bottle,500,500,1
dark beer|Beer|bottle,330,330,1
bourbon,whiskey,rye whiskey,scotch,irish whiskey|Whisky|bottle,700,700,1
dark rum,rum,white rum,light rum|Rum|bottle,700,700,1
vodka|Vodka|bottle,700,700,1
gin,london dry gin|Gin|bottle,700,700,1
tequila,tequila blanco|Tequila|bottle,700,700,1
brandy,cognac|Brandy|bottle,700,700,1
dry sherry,medium dry sherry,sherry,shaoxing wine,rice wine,chinese rice wine|Dry sherry|bottle,750,750,1
sake,dry sake|Sake|bottle,750,750,1
dry vermouth|Dry vermouth|bottle,750,750,1
sweet vermouth|Sweet vermouth|bottle,750,750,1
marsala,dry marsala,madeira|Marsala|bottle,750,750,1
campari|Campari|bottle,700,700,1
champagne|Sparkling wine|bottle,750,750,1
orange liqueur,triple sec,cointreau,grand marnier|Orange liqueur|bottle,500,500,1
wild rice|Wild rice|g,1,1.2,0
short grain rice|Pudding rice|g,1,1.2,0
sticky rice|Sticky rice|g,1,1.2,0
pappardelle|Pappardelle=pasta|g,1,2.5,0
wholewheat pasta,whole wheat pasta|Wholewheat pasta=pasta|g,1,2.5,0
egg fettuccine|Tagliatelle=pasta|g,1,2.5,0
noodle|Noodles|pack,250,600,4
wide rice noodle|Rice noodles|pack,250,600,4
dried chickpea|Dried chickpeas|g,1,1.25,0
dried black bean|Dried black beans|g,1,1.25,0
dried white bean,dried cannellini bean|Dried white beans|g,1,1.25,0
black eyed pea|Black-eyed beans|tin,400,350,1
broad bean|Broad beans|pack,500,800,1
whole wheat bread,multigrain bread,wholemeal bread,rye bread|Wholemeal bread|loaf,800,3000,14
brioche bread,brioche|Brioche|loaf,400,2000,10
ciabatta roll,potato roll,slider bun|Bread rolls|pack,300,0,6
ciabatta,ciabatta bread|Ciabatta|,270,1200,1
english muffin|English muffins|pack,250,0,4
bagel|Bagels|pack,425,0,5
whole wheat tortilla|Wholemeal tortillas=tortilla|pack,370,0,8
wonton wrapper|Wonton wrappers|pack,250,0,40
potato chip|Crisps|bag,150,1000,60
pretzel|Pretzels|bag,175,700,60
cornflake|Cornflakes|pack,500,4000,0
rice cereal,crispy rice cereal|Rice Krispies|pack,375,3500,0
granola|Granola|pack,500,1100,0
nori,nori sheet|Nori|pack,14,0,5
kombu,dried kombu|Kombu|pack,50,0,8
bonito flake|Bonito flakes|pack,30,600,0
dashi|Dashi|pack,40,0,1
dried apricot|Dried apricots|g,1,1.5,.12
prune|Prunes|g,1,1.4,.1
dried currant|Currants|g,1,1.6,0
dried cherry,dried tart cherry|Dried cherries|g,1,1.6,0
dried fig,dried black mission fig|Dried figs|g,1,1.5,.06
pumpkin seed,pepita|Pumpkin seeds|g,1,1.8,0
sunflower seed|Sunflower seeds|g,1,1.8,0
chia seed|Chia seeds|g,1,1.5,0
flax meal,ground flaxseed,flaxseed meal|Ground flaxseed|g,1,2.2,0
almond flour,almond meal,ground almond|Ground almonds|g,1,2.4,0
almond butter|Almond butter|jar,170,170,1
chocolate|Chocolate|g,1,1.4,0
unsweetened chocolate|Dark chocolate|g,1,1.4,0
semi sweet chocolate chip,bittersweet chocolate chip|Chocolate chips|g,1,1.4,0
milk chocolate chip|Milk chocolate chips|g,1,1.4,0
white chocolate chip|White chocolate chips|g,1,1.4,0
chocolate hazelnut spread,nutella|Chocolate hazelnut spread|jar,350,300,1
chocolate sandwich cookie|Oreos|pack,154,0,14
graham cracker crumb|Digestive biscuits|pack,400,900,25
gingersnap cookie,gingersnap|Ginger biscuits|pack,250,600,25
ladyfinger|Sponge fingers|pack,200,0,24
marshmallow,mini marshmallow|Marshmallows|bag,150,900,25
chocolate syrup,chocolate sauce|Chocolate sauce|bottle,300,250,1
caramel sauce,dulce de leche|Caramel|tin,397,300,1
shredded coconut,flaked coconut,sweetened flaked coconut,unsweetened shredded coconut,coconut|Coconut flakes|pack,200,600,0
crystallized ginger,candied ginger|Stem ginger|jar,350,300,10
rice flour,white rice flour|Rice flour|g,1,1.6,0
chickpea flour|Gram flour|g,1,2,0
semolina,semolina flour|Semolina|g,1,1.4,0
buckwheat flour|Buckwheat flour|g,1,1.7,0
masa harina,masa|Masa harina|g,1,2,0
matzo meal|Matzo meal|g,1,2,0
instant polenta|Polenta|g,1,1.4,0
tamarind paste,tamarind concentrate|Tamarind paste|jar,200,170,1
preserved lemon|Preserved lemons|jar,220,220,4
maraschino cherry|Maraschino cherries|jar,225,250,30
shrimp paste|Shrimp paste|jar,90,80,1
water chestnut|Water chestnuts|tin,225,300,20
sardine|Sardines|tin,120,150,4
coconut milk,light coconut milk,full fat coconut milk|Coconut milk|tin,400,400,1
coconut cream|Coconut cream|tin,160,160,1
chopped tomato,crushed tomato,diced tomato,canned tomato,tinned tomato,stewed tomato,fire roasted tomato,tomatoes in juice,san marzano tomato|Tinned tomatoes|tin,400,400,1
tomato puree,tomato sauce,passata,marinara sauce,marinara,pizza sauce|Passata|pack,500,500,1
tomato paste|Tomato purée|tube,200,180,1
sun dried tomato,sundried tomato,oil packed sun dried tomato|Sun-dried tomatoes|jar,180,280,20
chickpea|Chickpeas|tin,400,350,1
black bean|Black beans|tin,400,350,1
kidney bean,red kidney bean|Kidney beans|tin,400,350,1
cannellini bean,white bean,great northern bean|Cannellini beans|tin,400,350,1
butter bean|Butter beans|tin,400,350,1
pinto bean|Pinto beans|tin,400,350,1
refried bean|Refried beans|tin,435,400,1
sweetcorn,corn kernel,corn|Sweetcorn|tin,200,260,1
frozen corn,frozen corn kernel|Frozen sweetcorn|pack,900,1300,1
frozen pea,pea,green pea,petit pois,baby pea|Frozen peas|pack,900,1400,1
tuna,tuna in oil,tuna in water|Tinned tuna|tin,145,200,1
anchovy,anchovy fillet,oil packed anchovy fillet,oil packed anchovy|Anchovies|tin,50,50,10
olive,green olive,castelvetrano olive|Green olives=olive|jar,200,300,40
black olive,kalamata olive,nicoise olive|Black olives=olive|jar,200,300,40
caper|Capers|jar,100,120,60
chipotle chilli in adobo,chipotle chilli in adobo sauce,chipotle chile in adobo,chipotle in adobo,chipotle pepper in adobo sauce,chipotle pepper in adobo|Chipotle chillies in adobo|tin,200,200,8
spaghetti,thin spaghetti,spaghetti pasta|Spaghetti=pasta|g,1,2.5,0
penne,penne pasta,penne rigate|Penne=pasta|g,1,2.5,0
linguine|Linguine=pasta|g,1,2.5,0
fettuccine,fettuccine pasta,tagliatelle|Tagliatelle=pasta|g,1,2.5,0
rigatoni|Rigatoni=pasta|g,1,2.5,0
macaroni,elbow macaroni,elbow pasta|Macaroni=pasta|g,1,2.5,0
fusilli,rotini,fusilli pasta,rotini pasta|Fusilli=pasta|g,1,2.5,0
farfalle,bow tie pasta,farfalle pasta|Farfalle=pasta|g,1,2.5,0
orecchiette|Orecchiette=pasta|g,1,2.5,0
pasta,dried pasta|Pasta=pasta/|g,1,2.5,0
orzo|Orzo|g,1,1.2,0
lasagne noodle,lasagne,lasagne sheet|Lasagne sheets|pack,375,0,15
egg noodle,dried egg noodle|Egg noodles|pack,250,600,4
rice noodle,rice vermicelli,vermicelli,rice vermicelli noodle,rice stick noodle|Rice noodles|pack,250,600,4
ramen,ramen noodle|Ramen noodles|pack,250,600,4
udon,udon noodle|Udon noodles|pack,300,600,2
soba,soba noodle|Soba noodles|pack,250,600,4
basmati rice|Basmati rice=rice|g,1,1.2,0
jasmine rice|Jasmine rice=rice|g,1,1.2,0
long grain rice,long grain white rice|Long grain rice=rice|g,1,1.2,0
rice,white rice,steamed rice,steamed white rice|Rice=rice/|g,1,1.2,0
brown rice|Brown rice|g,1,1.2,0
arborio rice,risotto rice|Arborio rice|g,1,1.2,0
sushi rice|Sushi rice|g,1,1.2,0
quinoa|Quinoa|g,1,1.3,0
couscous|Couscous|g,1,1.3,0
bulgur,bulgur wheat|Bulgur wheat|g,1,1.3,0
pearl barley,barley|Pearl barley|g,1,1.2,0
farro|Farro|g,1,1.2,0
polenta,cornmeal,yellow cornmeal|Polenta|g,1,1.4,0
red lentil|Red lentils|g,1,1.2,0
french lentil,green lentil,lentil,brown lentil,puy lentil,french green lentil|Green lentils|g,1,1.2,0
corn tortilla|Corn tortillas=tortilla|pack,250,0,8
flour tortilla,tortilla wrap|Flour tortillas=tortilla|pack,370,0,8
tortilla|Tortillas=tortilla/|pack,370,0,8
tortilla chip|Tortilla chips|bag,200,1200,80
pitta,pita,pita bread,pitta bread|Pitta breads|pack,360,0,6
naan,naan bread|Naan|pack,260,0,2
baguette|Baguette|,250,1500,1
sourdough bread,sourdough|Sourdough|loaf,800,3000,14
bread,sandwich bread,white bread,white sandwich bread,crusty bread,country bread,country style bread,rustic bread,toast|Bread|loaf,800,3000,14
hamburger bun,burger bun,brioche bun|Burger buns|pack,300,0,6
hot dog bun|Hot dog rolls|pack,300,0,6
panko,panko breadcrumb,panko bread crumb|Panko breadcrumbs|pack,200,900,0
breadcrumb,bread crumb,dry breadcrumb,dry bread crumb,italian breadcrumb,plain breadcrumb|Breadcrumbs|pack,200,450,0
almond,sliced almond,slivered almond,blanched almond,flaked almond|Almonds|g,1,1.7,.8
walnut,walnut half|Walnuts|g,1,2,.3
pecan,pecan half|Pecans|g,1,2.1,.4
cashew,raw cashew,cashew nut|Cashews|g,1,1.7,.6
peanut|Peanuts|g,1,1.6,1
pine nut|Pine nuts|g,1,1.7,0
hazelnut|Hazelnuts|g,1,1.7,.8
pistachio|Pistachios|g,1,1.9,1
raisin,golden raisin,sultana,currant|Raisins|g,1,1.6,0
dried cranberry|Dried cranberries|g,1,2,0
date,medjool date|Dates|pack,200,300,12
coconut flake,desiccated coconut,sweetened coconut,unsweetened coconut|Coconut flakes|pack,200,600,0
dark chocolate,bittersweet chocolate,semisweet chocolate|Dark chocolate|g,1,1.4,0
chocolate chip,semisweet chocolate chip,dark chocolate chip|Chocolate chips|g,1,1.4,0
milk chocolate|Milk chocolate|g,1,1.4,0
white chocolate|White chocolate|g,1,1.4,0
graham cracker,digestive biscuit|Digestive biscuits|pack,400,900,25
rolled oat,old fashioned oat,oat,porridge oat|Porridge oats|g,1,2.6,0
dry white wine,white wine|Dry white wine|bottle,750,750,1
dry red wine,red wine|Dry red wine|bottle,750,750,1
beer,lager,lager beer|Beer|bottle,330,330,1
yellow curry paste|Yellow curry paste=curry paste|jar,200,190,1
red curry paste,thai red curry paste|Red curry paste=curry paste|jar,200,190,1
green curry paste,thai green curry paste|Green curry paste=curry paste|jar,200,190,1
harissa,harissa paste,rose harissa|Harissa|jar,100,95,1
white miso,white miso paste|White miso=miso|pack,300,270,1
red miso,red miso paste|Red miso=miso|pack,300,270,1
miso,miso paste|Miso=miso/|pack,300,270,1
kimchi|Kimchi|jar,300,300,1
salsa|Salsa|jar,300,300,1
pesto,basil pesto|Pesto|jar,190,190,1
hummus|Hummus|pot,200,200,1`,
cupboard:`
cream of tartar|Cream of tartar
almond extract|Almond extract
peppermint extract|Peppermint extract
vanilla bean,vanilla pod,vanilla bean paste|Vanilla pod
cake flour|Plain flour|.45
rye flour|Rye flour|.45
potato starch,corn flour,tapioca starch,tapioca flour,arrowroot powder,arrowroot|Cornflour
gelatin,unflavored gelatin,powdered gelatin,gelatin powder,unflavored powdered gelatin|Gelatine
instant espresso powder,espresso powder,instant coffee|Instant coffee
caraway seed|Caraway seeds
celery seed|Celery seeds
poppy seed|Poppy seeds
nigella seed|Nigella seeds
fenugreek seed|Fenugreek seeds
dried fenugreek leaf|Dried fenugreek leaves
anise seed,aniseed|Aniseed
ground fennel,ground fennel seed|Fennel seeds
juniper berry|Juniper berries
star anise pod|Star anise
sichuan peppercorn|Sichuan peppercorns
pink peppercorn|Pink peppercorns
sumac,ground sumac|Sumac
zaatar|Za’atar
gochugaru|Gochugaru
kashmiri chilli powder|Chilli powder
cajun seasoning,creole seasoning|Cajun seasoning
adobo seasoning|Adobo seasoning
poultry seasoning|Poultry seasoning
lemon pepper|Lemon pepper
celery salt|Celery salt
garlic salt|Garlic salt
seasoned salt|Seasoned salt
fleur de sel,maldon sea salt,diamond crystal kosher salt|Salt
pumpkin pie spice|Mixed spice
mace,ground mace|Mace
dried mint|Dried mint
dried marjoram|Dried marjoram
dried tarragon|Dried tarragon
dried rubbed sage|Dried sage
liquid smoke|Liquid smoke
white balsamic vinegar|White balsamic vinegar
aged balsamic vinegar|Balsamic vinegar
malt vinegar|Malt vinegar
black vinegar,chinese black vinegar|Black vinegar
chilli oil|Chilli oil
walnut oil|Walnut oil
truffle oil|Truffle oil
avocado oil|Avocado oil
teriyaki sauce|Teriyaki sauce
buffalo sauce|Buffalo sauce
chilli garlic sauce,sambal oelek,hot chilli paste,chilli paste|Chilli paste
ginger garlic paste|Ginger garlic paste
garlic paste|Garlic paste
ginger paste|Ginger paste
wasabi paste,wasabi|Wasabi paste
honey mustard|Honey mustard
spicy brown mustard|Wholegrain mustard
vegan mayonnaise|Vegan mayonnaise
pomegranate molasses|Pomegranate molasses
agave nectar,agave syrup,agave|Agave syrup
dark corn syrup|Golden syrup
simple syrup|Sugar syrup
rose water|Rose water
orange flower water,orange blossom water|Orange blossom water
palm sugar,coconut sugar,muscovado sugar,dark muscovado sugar|Dark brown sugar=brown sugar|.85
cane sugar|Sugar=sugar/|.85
superfine granulated sugar,golden caster sugar|Caster sugar=sugar|.85
sprinkle,rainbow sprinkle|Sprinkles
food coloring,red food coloring,green food coloring,red gel food coloring,black food coloring|Food colouring
angostura bitter,orange bitter,bitter|Bitters
turkey stock|Chicken stock
fish stock|Fish stock
xanthan gum|Xanthan gum
matcha,matcha powder|Matcha
salt,kosher salt,sea salt,table salt,sea salt flake,maldon sea salt flake,maldon salt|Salt
black pepper,pepper,ground pepper,ground black pepper,cracked black pepper,cracked pepper,peppercorn,black peppercorn|Black pepper
white pepper,ground white pepper|White pepper
extra virgin olive oil,virgin olive oil|Extra virgin olive oil=olive oil
olive oil|Olive oil=olive oil/
vegetable oil,canola oil,grapeseed oil,neutral oil,safflower oil,sunflower oil,rapeseed oil,corn oil,oil,cooking oil,neutral cooking oil,frying oil|Vegetable oil
cooking spray,nonstick cooking spray,vegetable oil spray,nonstick vegetable oil spray,vegetable oil cooking spray,olive oil cooking spray,cooking oil spray,nonstick spray|Cooking spray
sesame oil,toasted sesame oil,asian sesame oil,oriental sesame oil,dark sesame oil|Sesame oil
coconut oil,virgin coconut oil,refined coconut oil|Coconut oil
peanut oil,groundnut oil|Groundnut oil
red wine vinegar|Red wine vinegar
white wine vinegar,champagne vinegar|White wine vinegar
balsamic vinegar|Balsamic vinegar
cider vinegar,apple cider vinegar|Cider vinegar
rice vinegar,rice wine vinegar,unseasoned rice vinegar,seasoned rice vinegar|Rice vinegar
sherry vinegar,sherry wine vinegar|Sherry vinegar
white vinegar,distilled white vinegar,vinegar|White vinegar
soy sauce,light soy sauce,tamari,tamari soy sauce,dark soy sauce|Soy sauce
fish sauce|Fish sauce
oyster sauce|Oyster sauce
hoisin sauce,hoisin|Hoisin sauce
worcestershire sauce,worcestershire|Worcestershire sauce
hot sauce,hot pepper sauce,tabasco,tabasco sauce|Hot sauce
sriracha,sriracha sauce,siracha|Sriracha
chilli sauce,sweet chilli sauce|Sweet chilli sauce
ketchup,tomato ketchup|Ketchup
mayonnaise,mayo|Mayonnaise
dijon mustard,mustard|Dijon mustard
wholegrain mustard,whole grain mustard,whole grain dijon mustard,grainy mustard,grain mustard,coarse grained mustard|Wholegrain mustard
yellow mustard|Yellow mustard
mirin|Mirin
barbecue sauce,bbq sauce|Barbecue sauce
peanut butter,creamy peanut butter,smooth peanut butter|Peanut butter
tahini,tahini paste|Tahini
honey,clear honey,runny honey|Honey
maple syrup|Maple syrup
golden syrup,corn syrup,light corn syrup|Golden syrup
treacle,molasses,unsulphured molasses,mild flavored molasses,dark molasses|Treacle
chicken stock,chicken bouillon,chicken stock cube,chicken bouillon cube,chicken bouillon powder|Chicken stock
beef stock,beef bouillon,beef stock cube|Beef stock
vegetable stock,veggie stock,vegetable stock cube,vegetable bouillon|Vegetable stock
stock,stock cube|Stock
plain flour,flour|Plain flour|.53
self raising flour|Self-raising flour|.53
bread flour,strong flour,strong white flour|Bread flour|.53
wholemeal flour|Wholemeal flour|.53
cornflour|Cornflour
caster sugar|Caster sugar=sugar|.85
granulated sugar,sugar,white sugar|Sugar=sugar/|.85
icing sugar|Icing sugar|.5
light brown sugar,golden brown sugar|Light brown sugar=brown sugar|.85
dark brown sugar|Dark brown sugar=brown sugar|.85
brown sugar|Brown sugar=brown sugar/|.85
demerara sugar,turbinado sugar,raw sugar|Demerara sugar|.85
baking powder|Baking powder
bicarbonate of soda,bicarbonate soda|Bicarbonate of soda
active dry yeast,dry yeast,instant yeast,yeast,dried yeast,fast action yeast|Dried yeast
vanilla extract,vanilla,vanilla essence|Vanilla extract
cocoa powder,unsweetened cocoa powder,cocoa,unsweetened cocoa,dutch process cocoa powder|Cocoa powder
cumin,ground cumin,cumin powder|Ground cumin
cumin seed|Cumin seeds
ground coriander,coriander powder|Ground coriander
coriander seed|Coriander seeds
paprika,sweet paprika,hungarian paprika|Paprika
smoked paprika,sweet smoked paprika,hot smoked paprika,spanish paprika|Smoked paprika
cayenne,cayenne pepper,ground cayenne pepper,ground cayenne,cayenne powder|Cayenne pepper
chilli flake,red pepper flake,red chilli flake,crushed red pepper,dried crushed red pepper,crushed red pepper flake,pepper flake,dried red pepper flake,dried chilli flake,dried red pepper,hot red pepper flake,aleppo pepper,aleppo style pepper|Chilli flakes
chilli powder,ancho chilli powder,red chilli powder,chipotle powder,chipotle chilli powder,hot chilli powder|Chilli powder
turmeric,ground turmeric,turmeric powder,ground tumeric,tumeric|Turmeric
ground cinnamon,cinnamon,cinnamon powder|Ground cinnamon
cinnamon stick|Cinnamon sticks
nutmeg,ground nutmeg|Nutmeg
ground ginger,ginger powder|Ground ginger
ground clove|Ground cloves
clove,whole clove|Cloves
ground allspice,allspice,allspice berry|Allspice
cardamom,ground cardamom|Ground cardamom
cardamom pod,green cardamom pod|Cardamom pods
star anise|Star anise
fennel seed|Fennel seeds
mustard seed,yellow mustard seed,black mustard seed,brown mustard seed|Mustard seeds
dry mustard,mustard powder,english mustard powder|Mustard powder
sesame seed,white sesame seed,black sesame seed|Sesame seeds
curry powder,mild curry powder,madras curry powder,hot curry powder|Curry powder
garam masala|Garam masala
chinese five spice powder,five spice powder,five spice,chinese five spice|Five-spice powder
garlic powder,garlic granule,granulated garlic|Garlic powder
onion powder,granulated onion,onion granule|Onion powder
italian seasoning,mixed herb,dried mixed herb,dried italian seasoning,herbes de provence|Dried mixed herbs
dried oregano,mexican oregano,dried mexican oregano|Dried oregano
dried thyme|Dried thyme
dried basil|Dried basil
dried rosemary|Dried rosemary
dried parsley|Dried parsley
dried dill,dill weed|Dried dill
dried sage,ground sage,rubbed sage|Dried sage
bay leaf,bay,turkish bay leaf,california bay leaf|Bay leaves
taco seasoning|Taco seasoning
old bay seasoning,old bay|Old Bay seasoning
saffron,saffron thread|Saffron`};
export const sections=[['veg','Fruit and veg'],['meat','Meat and fish'],['dairy','Dairy and chilled'],['other','Everything else'],['cupboard','Cupboard'],['optional','Optional extras'],['home','Check the cupboard']];
// What Settings offers to mark as already at home.
export const homeChoices=[['Basics','Salt,Black pepper,Olive oil,Vegetable oil,Cooking spray,Sugar,Plain flour,Chicken stock,Beef stock,Vegetable stock'],
 ['Spices','Ground cumin,Cumin seeds,Ground coriander,Paprika,Smoked paprika,Cayenne pepper,Chilli flakes,Chilli powder,Turmeric,Ground cinnamon,Nutmeg,Ground ginger,Allspice,Cloves,Ground cardamom,Fennel seeds,Mustard seeds,Sesame seeds,Curry powder,Garam masala,Five-spice powder,Garlic powder,Onion powder,White pepper'],
 ['Dried herbs','Dried mixed herbs,Dried oregano,Dried thyme,Dried basil,Dried rosemary,Dried parsley,Bay leaves'],
 ['Oils and vinegars','Extra virgin olive oil,Sesame oil,Coconut oil,Red wine vinegar,White wine vinegar,Balsamic vinegar,Cider vinegar,Rice vinegar,White vinegar'],
 ['Sauces and spreads','Soy sauce,Fish sauce,Oyster sauce,Worcestershire sauce,Hot sauce,Sriracha,Sweet chilli sauce,Ketchup,Mayonnaise,Dijon mustard,Wholegrain mustard,Honey,Maple syrup,Peanut butter,Tahini'],
 ['Baking','Caster sugar,Icing sugar,Light brown sugar,Dark brown sugar,Self-raising flour,Cornflour,Baking powder,Bicarbonate of soda,Dried yeast,Vanilla extract,Cocoa powder'],
 ['Often in','Rice,Pasta,Tinned tomatoes,Tomato purée,Garlic,Onion,Butter,Eggs,Milk']].map(([title,items])=>[title,items.split(',')]);

const words=text=>key(String(text).replace(/&/g,' and ')).split(' ').filter(Boolean).map(singular);
const spelling={chile:'chilli',chili:'chilli',chily:'chilli',chilie:'chilli',yoghurt:'yogurt',lasagna:'lasagne',broth:'stock',lasagn:'lasagne',flavoured:'flavored',mayonaise:'mayonnaise',leave:'leaf',halve:'half',chillie:'chilli',chilly:'chilli',jalapenoe:'jalapeno',parmigiana:'parmigiano'};
const normal=text=>words(text).map(w=>spelling[w]??w);
const known=new Map();
for(const [aisle,lines]of Object.entries(foods))for(const line of lines.trim().split('\n')){
 const [names,title,buy='']=line.split('|'),[name,group]=title.split('='),[base,plain]=(group??name).split('/');
 const food={name,aisle,base:base.toLowerCase(),plain:plain!==undefined,...(aisle==='cupboard'?{density:Number(buy)||0}:{})};
 if(aisle!=='cupboard'){const [label,g,ml,each]=buy.split(',');Object.assign(food,{label,g:Number(g),ml:Number(ml),each:Number(each)});}
 for(const n of names.split(','))known.set(normal(n).join(' '),food);
}
// Words that say how to cut, size, cook or choose something, but not what it is.
const describing=new Set(normal(`large medium small big tiny baby mini extra jumbo heaping heaped scant generous level about approximately approx additional more other chopped minced diced sliced slice slices crushed grated peeled halved quartered cubed shredded torn trimmed rinsed drained beaten softened melted sifted packed loosely firmly lightly roughly coarsely finely thinly thickly freshly well very thick thin cut squeezed shaved crumbled chilled cold cool cooled warm warmed hot room temperature ripe firm tender homemade store bought storebought store-bought cooked uncooked toasted roasted steamed pitted seeded deveined shelled hulled cored smashed pressed bruised split divided optional piece pieces inch cm mm handful sprig stalk rib stem leaf head bulb bunch wedge strip cube chunk pinch dash splash drizzle squeeze knob package pkg bag jar box container carton bottle ounce oz pound lb gram g kg ml cup tbsp tsp teaspoon tablespoon pint quart of a an the and fresh pure good quality best high organic natural raw whole all purpose unbleached bleached coarse fine flaky table low reduced sodium salt less fat free lean unsweetened unsalted salted plain mild sharp skinless boneless skin bone on in each one two three four half quantity amount unwaxed ground dried dry frozen thawed defrosted canned tinned can tin x round disk matchstick julienned floret kernel frond top tops part white green only light dark new uncured center thick-cut style part-skim shelf stable bite size sized long short country prepared ready made day old stale leftover regular asian chinese hungarian spanish italian english soft pt pound live favourite favorite your handfuls block jarred neutral wild sheet envelope packet log ball stick spear bottled thai filter unfiltered seedless vine ripened assorted unpeeled rounded cultivated aged unrefined blanched mature shaken concentrated double fashion drop splash rack racks`));
// Dropping one of these changes what you would buy, so it has to be part of the name unless the food says otherwise.
const telling=new Set(normal('wild smoked ground dried dry frozen salted unsalted cooked green white dark light short baby unsweetened canned tinned new hot sharp style'));
const harmless=new Map([['baby',/carrot|potato|courgette|aubergine|artichoke/],['ground',/pepper|mince|spice/],['salted',/peanut|cashew|almond|pistachio|chip/],['unsalted',/peanut|cashew|almond|pistachio|stock|butter/],['unsweetened',/coconut|cocoa|milk|chocolate/],['white',/spring onion|leek|bread|rice|mushroom|cheddar|sugar|flour/],['green',/spring onion|leek|cabbage|bean|lentil|chilli|asparagus/],['dark',/chocolate|soy|treacle|sesame/],['light',/soy|coconut|treacle|mayonnaise|beer|olive oil/],['cooked',/bacon|rice|pasta|noodle|quinoa|lentil|chickpea|bean|prawn|egg|couscous|farro|sausage/],['dry',/wine|mustard|pasta|rice|yeast|breadcrumb|vermouth|sherry|lentil|roasted|spaghetti|peanut|almond/],['dried',/pasta|linguine|penne|fettuccine|tagliatelle|rigatoni|macaroni|fusilli|noodle|spaghetti|yeast|breadcrumb|lentil|chilli flake|bay/],['hot',/chilli|paprika|curry|sauce|sausage/],['sharp',/cheddar|provolone/],['style',/./],['frozen',/pea|puff pastry|prawn|spinach|strawberry|blueberry|raspberry|blackberry|mango/],['short',/rice|pasta/],['new',/potato/],['tinned',/tomato|bean|chickpea|tuna|coconut|corn|anchovy|pineapple|chipotle/],['canned',/tomato|bean|chickpea|tuna|coconut|corn|anchovy|pineapple|chipotle/],['smoked',/$^/],['wild',/salmon|prawn|cod|halibut|rocket|blueberry|sea bass/]]);
const suits=(word,food,phrase)=>!telling.has(word)||(harmless.get(word)?.test(phrase+' '+food.name.toLowerCase())??false);
const skip=/^(?:(?:ice|iced|warm|hot|cold|cool|boiling|boiled|lukewarm|tepid|filtered|tap|distilled|room temperature|very|or|more|cooking|pasta) ?)*(?:water|ice|ice cubes?|cubes? ice)$/;
const equipment=/\b(?:special equipment|equipment|ingredient info|spice mill|thermometer|mortar|pestle|ice cream maker|skewers?|parchment|cheesecloth|kitchen twine|butcher twine|toothpicks?|cookie cutter|ramekins?|pie weights?|kitchen torch|pastry bag|piping bag|foil|springform|muffin tin|baking (?:sheet|dish|pan)|cake pan|food processor|blender|kitchen string|spatula|slicer|slow cooker|instant pot|popsicle sticks?|wood chips|potato ricer|spice grinder|\d-inch \S+ wok|roasting pan|are available at|can be found|available at)\b/i;
const optional=/\b(?:optional|for (?:serving|garnish|garnishing|topping|sprinkling|passing)|to (?:serve|garnish)|as garnish|garnish(?:es)?:|accompaniments?:?|if desired)\b/i;
const tail=/\s+(?:plus|for|at room|at cool|to taste|such as|with|without|preferably|cut|from|if|about|as needed|as desired|to serve|to garnish|divided|like|in (?:a|its|their|large|small|bite|thin|thick|\d)|each|see|or (?:more|less|to taste|as needed)|that|which|until|on the|off|removed|left|patted|broken|torn into|sliced into|chopped into|in shell|in the shell|packed in|on the)\b.*$/i;
const joined=/^(?:tomato(?:es)?|stocks?|broths?|oils?|juice|vinegars?|wine|miso|mustard|sugar|milk|beans?|paste|flour|sauce|peppers?|chil(?:l?ies|es?|is?|li)|onions?|cabbage|chocolate|potato(?:es)?|lettuce|rice|cream|yogh?urt|parsley|tortillas?|olives?|basil|raisins?|mushrooms?|thighs?|breasts?|leaf|leaves|noodles?|seeds?|mince|ribs?)$/i;

// The food a phrase names, if every other word in it only describes.
function lookUp(text){
 const all=normal(text);if(!all.length)return null;
 for(let end=all.length;end>0;end--){
  if(end<all.length&&!describing.has(all[end]))break;
  for(let start=0;start<end;start++){
   const phrase=all.slice(start,end).join(' '),food=known.get(phrase);if(!food)continue;
   const rest=[...all.slice(0,start),...all.slice(end)];
   if(rest.every(w=>(describing.has(w)||/^\d+$/.test(w)||/^(?:mccormick|hellmann|kraft|heinz|swanson|sliced)$/.test(w))&&suits(w,food,phrase)))return food;
  }
 }
 return null;
}
const cuts=[[/\bchicken (?:thigh|breast)/i,/\b(?:skin[- ]on|bone[- ]in|with skin|skin and bone)/i,'skin on '],[/\bchicken thigh/i,/\b(?:boneless|skinless|fillets?)\b/i,'boneless ']];
function find(raw){
 let text=String(raw).replace(/\([^)]*\)/g,' ').replace(/[*®™]/g,'').replace(/\s+/g,' ').trim();
 for(const [meat,cut,add]of cuts)if(meat.test(text)&&cut.test(text)){const bit=text.match(/chicken (thigh|breast)/i)[1].toLowerCase();return known.get(normal(add+'chicken '+bit).join(' '))??null;}
 text=(' '+text).replace(/^\s*to taste\s/i,' ').replace(/\b(?:whole|low[- ]fat|part|reduced[- ]fat)[- ](?:milk|skim)[- ](?=.*(?:yogh?urt|cheese|ricotta|mozzarella))/i,'').replace(tail,'').trim();
 let sofar='';
 for(const part of text.split(',')){sofar=(sofar+' '+part).trim();if(normal(sofar).every(w=>describing.has(w)))continue;return lookUp(sofar);}
 return lookUp(sofar);
}
// "peanut or vegetable oil": both choices, each with the word they share.
function choices(raw){
 const text=String(raw).replace(/\([^)]*\)/g,' ').replace(/\band\/or\b/gi,'or').replace(/\bor (?:more|less|as needed|to taste)\b/gi,' ').trim();
 let first='';for(const part of (' '+text).replace(/\s+(?:such as|preferably|for|plus|cut)\b.*$/i,'').split(',')){first=(first+' '+part).trim();if(!normal(first).every(w=>describing.has(w)))break;}
 if(!/\sor\s/i.test(first))return [text];
 const parts=first.split(/\s+or\s+/i),end=parts.at(-1).trim().split(' ').at(-1),head=parts[0].trim().match(/^(?:.*\b)?(chicken|beef|pork|lamb|turkey)\b/i)?.[1];
 return parts.map((p,n)=>{p=p.trim();if(n<parts.length-1&&joined.test(end)&&!joined.test(p.split(' ').at(-1))&&find(p+' '+end))return p+' '+end;if(n&&head&&!find(p)&&find(head+' '+p))return head+' '+p;return p;});
}
const tidyName=raw=>{
 let text=String(raw).replace(/\([^)]*\)/g,' ').replace(/[*®™]/g,'').replace(/\s+/g,' ').trim();text=(' '+text).replace(tail,'').trim()||text;
 const parts=text.split(',').map(p=>p.trim()).filter(Boolean);let out='';
 for(const p of parts){out=(out+' '+p).trim();if(!normal(out).every(w=>describing.has(w)))break;}
 // Only words that never change what you buy come off the front of a name we don't know.
 const lead=/^(?:(?:large|medium|small|finely|coarsely|roughly|thinly|freshly|lightly|loosely|firmly|packed|chopped|minced|diced|sliced|grated|crushed|peeled|shredded|crumbled|melted|softened|fresh|good[- ]quality|high[- ]quality|store[- ]bought|homemade|purchased|about|of|a|an|the|slices?|pieces?|handfuls?|pinch(?:es)?|dash(?:es)?|sprigs?|cups?|[\d\s\/½¼¾.–-]+(?:to [\d\s\/½¼¾.-]+)?[- ]?(?:pounds?|lbs?|ounces?|oz|inch|cm)\.?|or|plus|and|accompaniments?:|garnish:)\s+)+/i;
 out=out.replace(lead,'').trim()||out;return out[0]?.toUpperCase()+out.slice(1);
};
const guess=[['meat',/\b(?:chicken|beef|pork|lamb|veal|turkey|duck|venison|steaks?|ribs?|ham|sausages?|bacon|brisket|chops?|fish|salmon|tuna|trout|bass|snapper|halibut|tilapia|crab|lobster|oysters?|prawns?|fillets?|mince)\b(?!.*\b(?:sauce|seasoning|stock|soup|gravy)\b)/i],['dairy',/\b(?:cheese|cream|milk|yogh?urt|butter|custard)\b(?!.*\b(?:cookie|biscuit|cracker|powder)\b)/i],['veg',/\b(?:squash|lettuce|cabbage|greens|mushrooms?|onions?|tomato(?:es)?|pepper|chil(?:li|e)s?|herbs?|sprouts?|artichokes?|okra|apricots?|berries|melon|figs?|kiwi|papaya|radicchio|endive|escarole|leaves|potato(?:es)?|beans)\b(?!.*\b(?:sauce|dried|tinned|canned|can|jar|powder|paste)\b)/i]];
const spoken={one:1,two:2,three:3,four:4,a:1,an:1};
const tinned=/\b(?:cans?|tins?)\b/i;

// One recipe line can be several things to buy ("salt and pepper"), a choice, part of a lemon, or nothing at all.
export function toBuy(input){
 let i=toMetric(typeof input==='string'?parse(input):input);const raw=String(i.name??'').replace(/^\s*(?:(?:accompaniments?|garnish(?:es)?|toppings?)\s*:|(?:for frying|garnish)\s|n\/a\b|or\s+[\d½¼¾\s\/]+(?=[a-z]))\s*/i,'').trim()||String(i.name??'').trim(),line=(quantity(i)+' '+raw).trim(),plainText=normal(raw.replace(/\([^)]*\)/g,' ')).join(' ');
 if(!raw||equipment.test(raw)||skip.test(key(raw.replace(/\([^)]*\)/g,' ').split(',')[0].replace(tail,''))))return [];
 let amount=i.amount??(i.range?i.range[1]:null),unit=i.unit;const extra={line,optional:optional.test(String(i.name).replace(/\bplus\b.*$/i,''))};
 const make=(options,over={})=>({options,name:tidyName(raw),amount,unit,...extra,...over});
 // Lists without amounts: "Salt and black pepper", "sliced avocado, coriander and lime wedges (for serving)".
 if(amount===null&&!/half (?:and|&) half/i.test(raw)){
  const parts=raw.replace(/\([^)]*\)/g,' ').replace(/^(?:accompaniments?|garnish(?:es)?|toppings?|for serving)\s*:/i,'').split(/,|\band\b|&/i).map(p=>p.trim()).filter(Boolean);
  const got=parts.map(p=>({p,f:/\b(?:lemon|lime)\b.*\bwedges?|\bwedges?.*\b(?:lemon|lime)\b/i.test(p)?known.get(/lemon/i.test(p)?'lemon':'lime'):choices(p).map(find).find(Boolean)})).filter(x=>x.f);
  if(new Set(got.map(x=>x.f)).size>1){
   const others=parts.filter(p=>!got.some(x=>x.p===p)&&!/^(?:for|to|plus|such|about|if|or|preferably|cut|seeds?|skins?|stems?|leaves|ends|then|any|see|from|with|in|at|on|not|each)\b|(?:ed|ly)$/i.test(p)).map(p=>(' '+p).replace(tail,'').trim()).filter(p=>p&&p.split(' ').length<=4&&!normal(p).every(w=>describing.has(w)));
   return [...new Map(got.map(x=>[x.f,make([x.f],{part:/wedge/i.test(x.p)?'wedge':undefined})])).values(),...others.map(p=>make([],{name:tidyName(p)}))];
  }
 }
 const head=(' '+raw.replace(/\([^)]*\)/g,' ')).replace(tail,'').split(',')[0],citrus=normal(head),fruit=citrus.every(w=>describing.has(w)||/^(?:lemon|lime|orange|juice|zest|peel|rind|twist|wheel|round|meyer|key|navel|blood|or|to|of|vinegar|\d+|half|good|squeeze)$/.test(w))?citrus.find(w=>/^(?:lemon|lime|orange)$/.test(w)):null;
 if(fruit){
  const part=/zest|peel|rind|twist/.test(plainText)?/juice/.test(plainText)?'both':'zest':/juice/.test(plainText)?'juice':/wedge|slice|wheel|round/.test(plainText)?'wedge':'whole';
  const counted=raw.match(/\bof\s+(?:\d+\s*(?:to|or|[–-])\s*)?(\d+(?:\s*[½¼¾])?(?:\s*\/\s*\d+)?|[½¼¾]|one|two|three|four|an?)\s+(?:(?:large|small|medium|unwaxed|ripe|juicy)\s+)*(?:lemon|lime|orange)/i);
  const food=known.get(fruit);
  if(counted&&!unit){const n=spoken[counted[1].toLowerCase()]??parse(counted[1]+' x').amount??1;return [make([food],{amount:n*(amount??1),unit:'',part:'whole'})];}
  const alternatives=part==='juice'?choices(raw).map(find).filter(f=>f):[];
  return [make([food,...alternatives.filter(f=>f!==food)],{part})];
 }
 let options=[...new Set(choices(raw).map(find).filter(Boolean))];
 const inTin=tinned.test(raw)||unit==='tins';
 // A tin of tomatoes, tuna or corn is not the fresh one.
 if(inTin){const swap={Tomato:'tinned tomato','Cherry tomatoes':'tinned tomato'};options=options.map(f=>swap[f.name]?known.get(swap[f.name]):f);}
 const sized=raw.match(/^(?:(one|two|three|four|\d+)\s+)?\(?[\d.\s½¼¾⅓⅔\/–-]+(?:to [\d.\s-]+)?[\s-]*(?:oz|ounce|g|gram|ml|pound|lb)s?\.?(?:[^)a-z]*\))?\s*(cans?|tins?|jars?|packages?|pkgs?\.?|bags?|containers?|bottles?|boxe?s?|cartons?)\b\s*(?:or (?:can|jar|tin)s?\s+)?(.+)$/i);
 if(sized&&(!unit||amount===null)){const f=[...new Set(choices(sized[3]).map(find).filter(Boolean))].map(f=>f.name==='Tomato'&&/can|tin/i.test(sized[2])?known.get('tinned tomato'):f);if(f.length)return [make(f,{amount:(amount??1)*(spoken[sized[1]?.toLowerCase()]??(Number(sized[1])||1)),unit:/can|tin/i.test(sized[2])?'tins':'packs'})];}
 const each=!unit&&amount!==null&&options[0]?.label==='g'?raw.match(/^\(?(?:[\d\s\/½¼¾.]+[- ]*(?:to|[–-])\s*)?(\d+(?:[\s-]+\d\/\d|\s*[½¼¾]|\.\d+)?|[½¼¾]|\d\/\d)[\s-]*(lb|pound|oz|ounce|g|gram)s?\b/i):null;
 if(each){const w=toMetric(parse(each[1].replace('-',' ')+' '+each[2]+' x'));if(w.amount&&w.unit==='g')return [make(options,{amount:w.amount*amount,unit:'g'})];}
 if(options[0]?.name==='Garlic'){if(/\b(?:heads?|bulbs?)\b/i.test(raw)&&!/clove/i.test(raw))unit='packs';else if(!unit)unit='cloves';}
 if(options[0]?.name==='Celery'&&!unit&&/\b(?:heads?|bunch)\b/i.test(raw))unit='packs';
 if(options[0]?.name==='Eggs')return [make(options,{part:'whole'})];
 const egg=plainText.match(/^(?:.* )?egg (yolk|white)\b/);if(egg&&!/hard|boiled/.test(plainText))return [make([known.get('egg')],{part:egg[1]})];
 return [make(options,{amount,unit})];
}

const nice=n=>n>=1000?Math.ceil(n/50-.02)*50:n>=100?Math.ceil(n/10-.05)*10:Math.max(5,Math.ceil(n/5-.05)*5);
const up=n=>Math.max(1,Math.ceil(n-.08));
const joinText=list=>[...new Set(list.filter(Boolean))].join(' + ').slice(0,40);
function addPlain(parts){ // no idea how it is sold: add like with like
 const sums=new Map();for(const p of parts)if(p.amount!==null)sums.set(p.unit,(sums.get(p.unit)??0)+p.amount);
 if(!sums.size)return {amount:null,unit:'',quantityText:''};
 const list=[...sums].map(([unit,n])=>({unit,amount:unit==='g'||unit==='ml'?nice(n):unit?Math.ceil(n-.01):Math.ceil(n*2-.01)/2}));
 return list.length===1?list[0]:{amount:null,unit:'',quantityText:joinText(list.map(quantity))};
}
function howMuch(food,parts){
 if(!food)return addPlain(parts);
 const some=parts.filter(p=>p.amount!==null);
 if(food.aisle==='cupboard'){
  // A spoonful of something from the cupboard is just "get some"; only larger amounts are worth stating.
  let g=0,ml=0;for(const p of some){if(p.unit==='g')g+=p.amount;else if(p.unit==='ml')ml+=p.amount;}
  if(food.density){g+=ml*food.density;ml=0;}
  return g>=50?{amount:nice(g+ml),unit:'g'}:ml>=60?{amount:nice(ml+g),unit:'ml'}:{amount:null,unit:'',quantityText:''};
 }
 if(parts.some(p=>p.part)){
  const of=name=>parts.filter(p=>p.part===name),eggs=food.name==='Eggs',size=eggs?{yolk:1,white:1}:{juice:{Lemon:45,Lime:30,Orange:80}[food.name],zest:{Lemon:15,Lime:10,Orange:20}[food.name]};
  const portion=(p,ml)=>p.amount===null?.5:p.unit==='ml'?p.amount/ml:p.unit==='g'?p.amount/food.g:p.unit?p.amount:p.part==='wedge'?p.amount/8:p.part==='zest'||p.part==='juice'?Math.min(p.amount,p.amount>3?1:p.amount):p.amount;
  const sum=(name,ml)=>of(name).reduce((n,p)=>n+portion(p,ml),0);
  const total=eggs?sum('whole',50)+Math.max(sum('yolk',18),sum('white',30)):sum('whole',food.ml)+sum('both',food.ml)+sum('wedge',food.ml)+Math.max(sum('juice',size.juice),sum('zest',size.zest))+parts.filter(p=>!p.part).reduce((n,p)=>n+portion(p,food.ml),0);
  return {amount:up(total),unit:''};
 }
 const every=u=>some.length&&some.every(p=>p.unit===u);
 if(food.label==='g'){
  if(!some.length)return {amount:null,unit:'',quantityText:''};
  if(every('')&&!food.each)return {amount:Math.ceil(some.reduce((n,p)=>n+p.amount,0)-.01),unit:'packs'};
  if(every(''))return food.each&&food.each<.02?{amount:Math.ceil(some.reduce((n,p)=>n+p.amount,0)-.01),unit:''}:addWeight();
  return addWeight();
 }
 if(food.label===''&&every('g')){const g=some.reduce((n,p)=>n+p.amount,0);if(g>=food.g*2)return {amount:nice(g),unit:'g'};}
 function addWeight(){let total=0;for(const p of some){if(p.unit==='g')total+=p.amount;else if(p.unit==='ml'&&food.ml)total+=p.amount/food.ml;else if(p.unit===''&&food.each)total+=p.amount/food.each;else return addPlain(some);}return {amount:nice(total),unit:'g'};}
 let total=0;for(const p of some)total+=p.unit==='g'?p.amount/food.g:p.unit==='ml'?(food.ml?p.amount/food.ml:0):p.unit===''||p.unit==='cloves'?p.amount/(food.each||1):p.unit==='pinches'?0:p.amount;
 return {amount:up(total),unit:food.label};
}
const plural=(name,n)=>n>1&&!/,|s$/.test(name)?/(?:tomato|potato)$/i.test(name)?name+'es':/[^aeiou]y$/i.test(name)?name.slice(0,-1)+'ies':/(?:ch|sh|s|x)$/i.test(name)?name:name.endsWith('leaf')?name:/chilli$/.test(name)?name+'es':name+'s':name;

// home: names kept at home. assume: nobody has been through the list in Settings yet, so the whole cupboard starts unticked.
export function shoppingList(ingredients,{home=null,assume=home===null,overrides=new Map()}={}){
 const bought=ingredients.flatMap(toBuy),certain=new Set(bought.filter(b=>b.options.length===1).map(b=>b.options[0].base));
 const rows=new Map();
 for(const b of bought){
  const food=b.options.find(f=>certain.has(f.base))??b.options[0]??null,id=food?food.name.toLowerCase():normal(b.name).join(' ');
  const row=rows.get(id)??{id,food,name:food?.name??b.name,parts:[]};row.parts.push(b);rows.set(id,row);
 }
 // The named type wins: a plain onion joins the white one. With two named types, it joins the first that isn't red.
 for(const row of [...rows.values()].filter(r=>r.food?.plain)){
  const named=[...rows.values()].filter(r=>r!==row&&r.food?.base===row.food.base);if(!named.length)continue;
  const into=named.find(r=>!/^red onion/i.test(r.name))??named[0];into.parts.push(...row.parts);rows.delete(row.id);
 }
 const kept=home&&new Set(home.map(homeKey));
 return [...rows.values()].map(({id,food,name,parts})=>{
  const amount=howMuch(food,parts),cupboard=food?.aisle==='cupboard',have=assume&&cupboard||(kept?kept.has(homeKey(name))||!!food&&food.aisle!=='cupboard'&&food.base!==food.name.toLowerCase()&&kept.has(homeKey(food.base)):false);
  const aisle=have?'home':parts.every(p=>p.optional)?'optional':food?.aisle??guess.find(([,test])=>test.test(name))?.[0]??'other';
  const title=food&&food.label===''&&amount.amount>1?plural(name,amount.unit===''?amount.amount:2):name;
  return {name:title,amount:null,unit:'',quantityText:'',...amount,identity:id,aisle,kept:!!kept&&kept.has(homeKey(name)),from:[...new Set(parts.map(p=>p.line))],selected:!['home','optional'].includes(aisle),...overrides.get(id)};
 }).sort((a,b)=>sections.findIndex(s=>s[0]===a.aisle)-sections.findIndex(s=>s[0]===b.aisle));
}
// "Onion", "onions" and "Onions, diced" are all the same thing at home or in Tally.
export const homeKey=name=>{const food=find(name);return food?food.name.toLowerCase():normal(name).join(' ');};
export const homeName=name=>find(name)?.name??tidyName(name);

const labels='bulb|jar|bottle|pot|bag|head|piece|pint|carton|tube|tub|loaf',labelled=new RegExp(String.raw`^(\d+(?:\.\d+)?)\s*(${labels})(?:s|es)?$`,'i');
export function readAmount(value){
 const text=String(value??'').trim();if(!text)return {amount:null,unit:'',quantityText:''};
 const found=text.match(labelled)??(/^\d+\s*loaves$/i.test(text)?[0,parseInt(text),'loaf']:null);if(found&&Number(found[1])>0)return {amount:Number(found[1]),unit:found[2].toLowerCase(),quantityText:''};
 const p=parse(text+' ingredient');if(!p.needsReview&&p.amount>0&&p.name==='ingredient'){const m=toMetric(p);return {amount:m.amount,unit:m.unit,quantityText:''};}
 return {amount:null,unit:'',quantityText:text.slice(0,40)};
}
const isLabel=new RegExp(`^(?:${labels})$`),same={tin:'tins',pack:'packs',bunch:'bunches'};
export function showAmount(row){
 if(row.amount===null)return row.quantityText??'';
 if(isLabel.test(row.unit))return `${Math.round(row.amount*100)/100} ${row.amount>1?row.unit==='loaf'?'loaves':row.unit+'s':row.unit}`;
 return quantity({...row,unit:same[row.unit]??row.unit});
}
// Adding to something already in Tally. Amounts that don't add up are kept side by side: "250 g + 1 pack".
export function addAmounts(existing,incoming){
 const text=String(existing??'').trim(),more=showAmount(incoming);if(!text)return more;if(!more)return text;
 const times=text.match(/^(.*?)\s*[×x]\s*(\d+)$/i),a=readAmount(times?times[1]||times[2]:text);if(times?.[1]&&a.amount!==null)a.amount*=Number(times[2]);
 const b={...incoming,unit:same[incoming.unit]??incoming.unit};a.unit=same[a.unit]??a.unit;
 if(a.amount!==null&&b.amount!==null&&a.unit===b.unit)return showAmount({...a,amount:a.amount+b.amount});
 return `${text} + ${more}`.slice(0,60);
}
