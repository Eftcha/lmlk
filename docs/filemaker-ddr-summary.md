# Base tables

## Locus  (records: 5534)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Locus number | Number | Normal |  | NotEmpty; Unique; strict Numeric; range 001-499 |  |
| Description | Text | Normal |  |  |  |
| Season | Number | Normal | const=13 |  |  |
| Square | Text | Normal |  |  |  |
| Status | Text | Normal |  |  |  |
| Complex | Text | Normal |  |  |  |
| Unit | Text | Normal |  |  |  |
| Soil Type | Text | Normal |  |  |  |
| Type | Text | Normal |  |  |  |
| North | Text | Normal |  |  |  |
| East | Text | Normal |  |  |  |
| South | Text | Normal |  |  |  |
| West | Text | Normal |  |  |  |
| Date Open | Date | Normal |  |  |  |
| Date Close | Date | Normal |  |  |  |
| Opening level | Text | Normal |  |  |  |
| Closing level | Text | Normal |  | strict Numeric |  |
| Floor Level | Text | Normal |  |  |  |
| Period | Text | Normal |  |  |  |
| Stratum | Number | Normal |  |  |  |
| Phase | Text | Normal |  |  |  |
| Picture | Binary | Normal |  |  |  |
| Plan | Binary | Normal |  |  |  |
| Loci above | Text | Normal |  |  |  |
| Loci below | Text | Normal |  |  |  |
| Loci adjoining | Text | Normal |  |  |  |
| Loci intersected | Text | Normal |  |  |  |
| Loci intersected by | Text | Normal |  |  |  |
| Loci intersects | Text | Normal |  |  |  |
| Loci equals | Text | Normal |  |  |  |
| Picture 2 | Binary | Normal |  |  |  |
| Picture 3 | Binary | Normal |  |  |  |
| Picrure 4 | Binary | Normal |  |  |  |
| Contact numbers | Text | Normal |  |  |  |
| Archit. type | Text | Normal |  |  |  |
| no Permit | Text | Normal |  |  |  |
| Context | Text | Normal |  |  |  |
| date of change | Text | Normal |  |  |  |
| time of change | Text | Normal |  |  |  |
| User | Text | Normal |  |  |  |
| empty | Text | Normal |  |  |  |
| CONTACT1 | Text | Normal |  |  |  |
| CONTACT2 | Text | Normal |  |  |  |
| CONTACT3 | Text | Normal |  |  |  |
| CONTACT4 | Text | Normal |  |  |  |
| AZK | Text | Normal | const=AZK |  |  |
| SLASH | Text | Normal | const=/ |  |  |
| LOCUS COMPLETE | Text | Normal | calc: "AZK" & "/" & Season & "/" & AREA1 & "/" & "L"&Locus number |  |  |
| AREA1 | Text | Normal | const=E1 | NotEmpty; VL:Area List |  |
| Activity | Text | Normal |  |  |  |
| Relevant for Report 1 | Text | Normal |  |  |  |
| Process of excavation | Text | Normal |  |  |  |
| Final Locus | Text | Normal |  |  |  |
| Context report | Text | Normal |  |  |  |
| Objects report | Text | Normal |  |  |  |
| test | Text | Normal |  |  |  |
| Quality | Text | Normal |  |  |  |
| contemporary | Text | Normal |  |  |  |
| Inclusions | Text | Normal |  |  |  |
| Loci abutts | Text | Normal |  |  |  |
| Loci abutted by | Text | Normal |  |  |  |
| Short Description | Text | Normal |  |  |  |
| Pottery | Text | Normal |  |  |  |
| Faunal | Text | Normal |  |  |  |
| Otherr | Text | Normal |  |  |  |
| ORIGINAL PHASE | Text | Normal | no-edit |  |  |
| Comment for editing | Text | Normal |  |  |  |

## Daily Baskets List  (records: 38201)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Basket Number | Number | Normal |  | Unique; strict Numeric |  |
| Northing | Number | Normal |  |  |  |
| Easting | Number | Normal |  |  |  |
| Level | Number | Normal |  |  |  |
| Locus number | Number | Normal | lookup Daily Baskets List 3::Locus number | NotEmpty |  |
| Content | Text | Normal |  |  |  |
| Status | Text | Normal |  |  |  |
| Quant.2 | Number | Normal |  |  |  |
| Comment | Text | Normal |  |  |  |
| Period 1 | Text | Normal |  |  |  |
| Quant. 1 | Number | Normal |  |  |  |
| Quant.3 | Number | Normal |  |  |  |
| Period 2 | Text | Normal |  |  |  |
| Period 3 | Text | Normal |  | VL:Period list |  |
| Quant g. | Number | Normal |  |  |  |
| Period of finds22 | Text | Normal |  |  |  |
| Quant of finds22 | Text | Normal |  |  |  |
| Description22 | Text | Normal |  |  |  |
| Number22 | Text | Normal |  |  |  |
| Description23 | Text | Normal |  |  |  |
| Description25 | Text | Normal |  |  |  |
| Description26 | Text | Normal |  |  |  |
| Description27 | Text | Normal |  |  |  |
| Description14 | Text | Normal |  |  |  |
| Description13 | Text | Normal |  |  |  |
| Description15 | Text | Normal |  |  |  |
| Description16 | Text | Normal |  |  |  |
| Description17 | Text | Normal |  |  |  |
| Description18 | Text | Normal |  |  |  |
| Description19 | Text | Normal |  |  |  |
| Description20 | Text | Normal |  |  |  |
| Number2 | Text | Normal |  |  |  |
| Number10 | Text | Normal |  |  |  |
| Number11 | Text | Normal |  |  |  |
| Number12 | Text | Normal |  |  |  |
| Number13 | Text | Normal |  |  |  |
| Number14 | Text | Normal |  |  |  |
| Number15 | Text | Normal |  |  |  |
| Number16 | Text | Normal |  |  |  |
| Number17 | Text | Normal |  |  |  |
| Number20 | Text | Normal |  |  |  |
| Code1 | Text | Normal |  |  |  |
| Code2 | Text | Normal |  |  |  |
| Code10 | Text | Normal |  |  |  |
| Code4 | Text | Normal |  |  |  |
| Code6 | Text | Normal |  |  |  |
| Code7 | Text | Normal |  |  |  |
| Code8 | Text | Normal |  |  |  |
| Code9 | Text | Normal |  |  |  |
| Period of finds10 | Text | Normal |  |  |  |
| Period of finds11 | Text | Normal |  |  |  |
| Period of finds12 | Text | Normal |  |  |  |
| Period of finds13 | Text | Normal |  |  |  |
| Period of finds14 | Text | Normal |  |  |  |
| Period of finds15 | Text | Normal |  |  |  |
| Period of finds16 | Text | Normal |  |  |  |
| Period of finds17 | Text | Normal |  |  |  |
| Period of finds18 | Text | Normal |  |  |  |
| Period of finds19 | Text | Normal |  |  |  |
| Period of finds20 | Text | Normal |  |  |  |
| Quant of finds2 | Text | Normal |  |  |  |
| Quant of finds3 | Text | Normal |  |  |  |
| Quant of finds4 | Text | Normal |  |  |  |
| Quant of finds5 | Text | Normal |  |  |  |
| Quant of finds6 | Text | Normal |  |  |  |
| Quant of finds7 | Text | Normal |  |  |  |
| Quant of finds8 | Text | Normal |  |  |  |
| Quant of finds9 | Text | Normal |  |  |  |
| Quant of finds10 | Text | Normal |  |  |  |
| Quant of finds11 | Text | Normal |  |  |  |
| Quant of finds12 | Text | Normal |  |  |  |
| Quant of finds13 | Text | Normal |  |  |  |
| Quant of finds14 | Text | Normal |  |  |  |
| Quant of finds15 | Text | Normal |  |  |  |
| Quant of finds16 | Text | Normal |  |  |  |
| Quant of finds17 | Text | Normal |  |  |  |
| Quant of finds18 | Text | Normal |  |  |  |
| Quant of finds19 | Text | Normal |  |  |  |
| Quant of finds20 | Text | Normal |  |  |  |
| Description24 | Text | Normal |  |  |  |
| Description21 | Text | Normal |  |  |  |
| Number21 | Text | Normal |  |  |  |
| Period of finds21 | Text | Normal |  |  |  |
| Quant of finds21 | Text | Normal |  |  |  |
| Code3 | Text | Normal |  |  |  |
| Code5 | Text | Normal |  |  |  |
| Number1 | Text | Normal |  |  |  |
| Number3 | Text | Normal |  |  |  |
| Number4 | Text | Normal |  |  |  |
| Number5 | Text | Normal |  |  |  |
| Number6 | Text | Normal |  |  |  |
| Number0 | Text | Normal |  |  |  |
| Number23 | Text | Normal |  |  |  |
| Number24 | Text | Normal |  |  |  |
| Number25 | Text | Normal |  |  |  |
| Number26 | Text | Normal |  |  |  |
| Number30 | Text | Normal |  |  |  |
| Number31 | Text | Normal |  |  |  |
| Number32 | Text | Normal |  |  |  |
| Number33 | Text | Normal |  |  |  |
| Number34 | Text | Normal |  |  |  |
| Number35 | Text | Normal |  |  |  |
| Number36 | Text | Normal |  |  |  |
| Number40 | Text | Normal |  |  |  |
| Number41 | Text | Normal |  |  |  |
| Number42 | Text | Normal |  |  |  |
| Number43 | Text | Normal |  |  |  |
| Number44 | Text | Normal |  |  |  |
| Number45 | Text | Normal |  |  |  |
| Number46 | Text | Normal |  |  |  |
| Number50 | Text | Normal |  |  |  |
| Number51 | Text | Normal |  |  |  |
| Number52 | Text | Normal |  |  |  |
| Number53 | Text | Normal |  |  |  |
| Number54 | Text | Normal |  |  |  |
| Number55 | Text | Normal |  |  |  |
| Number56 | Text | Normal |  |  |  |
| Number60 | Text | Normal |  |  |  |
| Number61 | Text | Normal |  |  |  |
| Number62 | Text | Normal |  |  |  |
| Number63 | Text | Normal |  |  |  |
| Number64 | Text | Normal |  |  |  |
| Number65 | Text | Normal |  |  |  |
| Number66 | Text | Normal |  |  |  |
| Number70 | Text | Normal |  |  |  |
| Number71 | Text | Normal |  |  |  |
| Number72 | Text | Normal |  |  |  |
| Number73 | Text | Normal |  |  |  |
| Number74 | Text | Normal |  |  |  |
| Number75 | Text | Normal |  |  |  |
| Number76 | Text | Normal |  |  |  |
| from level | Number | Normal |  |  |  |
| date of change | Text | Normal |  |  |  |
| time of change | Text | Normal |  |  |  |
| user | Text | Normal |  |  |  |
| all Periods | Text | Calculated |  |  | Period 1&  "  "& Period 2 & "  " & Period 3 |
| date | Date | Normal |  | NotEmpty |  |
| Period 4 | Text | Normal |  |  |  |
| SQUARE | Text | Normal |  |  |  |
| AREA1 | Text | Normal | const=E1 |  |  |
| Quant.4 | Number | Normal |  |  |  |
| SEASON | Text | Normal | const=12 |  |  |
| Northing totalstation | Number | Normal |  |  |  |
| Easting totalstation | Number | Normal |  |  |  |
| Related Pottery Basket | Text | Normal |  |  |  |
| List of Related Baskets | Text | Normal |  |  |  |
| Field 195 | Text | Normal |  |  |  |
| Field 196 | Text | Normal |  |  |  |

## Object  (records: 9978)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Basket Number | Number | Normal |  | NotEmpty; Unique | // First Part of Object Number |
| Serial Number | Number | Normal |  | NotEmpty; strict Numeric | // Second Part of Object Number |
| Object description | Text | Normal |  |  |  |
| Type | Text | Normal |  |  | // First Part of Object Number |
| Material | Text | Normal |  |  |  |
| Material desc. | Text | Normal |  |  |  |
| Joining Bascket | Text | Normal |  |  | // First Part of Object Number |
| picture | Binary | Normal |  |  | // First Part of Object Number |
| Drawing | Binary | Normal |  |  | // First Part of Object Number |
| Located | Text | Normal |  |  | // First Part of Object Number |
| Locus | Text | Normal |  |  | // First Part of Object Number |
| Area | Text | Normal |  |  | // First Part of Object Number |
| Period | Text | Normal |  |  | // First Part of Object Number |
| Diameter | Text | Normal |  |  | // First Part of Object Number |
| Weight | Text | Normal |  |  | // First Part of Object Number |
| Length | Text | Normal |  |  | // First Part of Object Number |
| Width | Text | Normal |  |  | // First Part of Object Number |
| Object | Text | Normal |  |  |  |
| Level | Text | Normal | lookup Daily Baskets List::from level |  |  |
| Contact number | Text | Normal |  |  |  |
| Stratum | Text | Normal |  |  |  |
| Measure | Text | Normal |  |  |  |
| Measures Weight | Text | Normal |  |  |  |
| Period2 | Text | Normal |  |  | // may be dont need |
| list | Text | Normal |  | Unique | // maby not neaded |
| Object number | Text | Calculated |  |  | Basket Number & "/" & Serial Number |
| date of change | Text | Normal |  |  |  |
| time of change | Text | Normal |  |  |  |
| user | Text | Normal |  |  |  |
| picture2 | Binary | Normal | calc: GetThumbnail ( picture2; 600 ; 600) |  |  |
| picture3 | Binary | Normal |  |  |  |
| empty | Text | Normal |  |  |  |
| CONTACT1 | Binary | Normal |  |  |  |
| CONTACT2 | Text | Normal |  |  |  |
| CONTACT3 | Text | Normal |  |  |  |
| CONTACT4 | Text | Normal |  |  |  |
| Level locus | Text | Normal |  |  |  |
| Joining Bascket 2 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 3 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 4 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 5 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 6 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 7 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 8 | Text | Normal |  |  | // First Part of Object Number |
| Level locus 2 | Text | Normal |  |  |  |
| Level locus 3 | Text | Normal |  |  |  |
| Level locus 4 | Text | Normal |  |  |  |
| Level locus 5 | Text | Normal |  |  |  |
| Level locus 6 | Text | Normal |  |  |  |
| Level locus 7 | Text | Normal |  |  |  |
| Level locus 8 | Text | Normal |  |  |  |
| Joining Bascket 9 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 10 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 11 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 12 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 13 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 14 | Text | Normal |  |  | // First Part of Object Number |
| Joining Bascket 15 | Text | Normal |  |  | // First Part of Object Number |
| Level locus 10 | Text | Normal |  |  |  |
| Level locus 9 | Text | Normal |  |  |  |
| Level locus 11 | Text | Normal |  |  |  |
| Level locus 12 | Text | Normal |  |  |  |
| Level locus 13 | Text | Normal |  |  |  |
| Level locus 14 | Text | Normal |  |  |  |
| Level locus 15 | Text | Normal |  |  |  |
| Relevant for spatial plan | Text | Normal |  |  |  |
| Field 96 | Text | Normal |  |  |  |
| Field 97 | Text | Normal |  |  |  |
| Context | Text | Normal |  |  |  |
| Burnished | Text | Normal |  |  |  |
| Slipped | Text | Normal |  |  |  |
| Included in Azekah I | Text | Normal |  |  |  |
| Drawn | Text | Normal |  |  |  |
| Pictured | Text | Normal |  |  |  |
| Location | Text | Normal |  |  |  |
| Field 106 | Text | Normal |  |  |  |
| Taken to research | Text | Normal |  |  |  |

## Wall  (records: 0)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Wall number | Text | Normal |  | NotEmpty; Unique |  |
| Square | Text | Normal |  |  |  |
| Area | Text | Normal |  |  |  |
| Material | Text | Normal |  |  |  |
| Top level 1 | Text | Normal |  |  |  |
| Bottem  level_of_complete_wall | Text | Normal |  |  |  |
| Length | Text | Normal |  |  |  |
| Width | Text | Normal |  |  |  |
| Rows | Text | Normal |  |  |  |
| Courses | Text | Normal |  |  |  |
| Stone size 1 | Text | Normal |  |  |  |
| Binding | Text | Normal |  |  |  |
| Part of wall | Text | Normal |  |  |  |
| Excavated as locus | Text | Normal |  |  |  |
| Related floor | Text | Normal |  |  |  |
| Related walls | Text | Normal |  |  |  |
| Phase | Text | Normal |  |  |  |
| Stratum | Text | Normal |  |  |  |
| Period | Text | Normal |  |  |  |
| Description | Text | Normal |  |  |  |
| Picture | Binary | Normal |  |  |  |
| Plan | Binary | Normal |  |  |  |
| Comments | Text | Normal |  |  |  |
| Picture 2 | Binary | Normal |  |  |  |
| Picture 3 | Binary | Normal |  |  |  |
| Contact numbers | Text | Normal |  |  |  |
| Orientation from | Text | Normal |  |  |  |
| Orientation to | Text | Normal |  |  |  |
| Courses min | Text | Normal |  |  |  |
| Courses max | Text | Normal |  |  |  |
| Rows min | Text | Normal |  |  |  |
| Rows max | Text | Normal |  |  |  |
| Stone size 2 | Text | Normal |  |  |  |
| Stone size 3 | Text | Normal |  |  |  |
| Stone size 4 | Text | Normal |  |  |  |
| Mesures | Text | Normal |  |  |  |
| Agoining Loci | Text | Normal |  |  |  |
| Loci below | Text | Normal |  |  |  |
| loci above | Text | Normal |  |  |  |
| Wall intersected by | Text | Normal |  |  |  |
| Wall intersects | Text | Normal |  |  |  |
| abuts | Text | Normal |  |  |  |
| abutted by | Text | Normal |  |  |  |
| bonds with | Text | Normal |  |  |  |
| Stone size 5 | Text | Normal |  |  |  |
| Stone size 6 | Text | Normal |  |  |  |
| date of change | Date | Normal |  |  |  |
| time of change | Time | Normal |  |  |  |
| user | Text | Normal |  |  |  |
| description of foundation | Text | Normal |  |  |  |
| top level of foundation | Text | Normal |  |  |  |
| Stones_description | Text | Normal |  |  |  |
| Opening date | Date | Normal |  | NotEmpty |  |

## Feature  (records: 1607)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Feature No | Text | Normal |  | NotEmpty; strict Numeric; range 500-999 |  |
| Season | Text | Normal | const=13 |  |  |
| Square | Text | Normal |  |  |  |
| Dug as Locus | Text | Normal | calc: "AZK/" & Season & "/" & AREA1 & "/" & "L" |  |  |
| Complex | Text | Normal |  |  |  |
| Unit | Text | Normal |  |  |  |
| Building Technique | Text | Normal |  |  |  |
| Type | Text | Normal |  |  |  |
| open date | Date | Normal |  |  |  |
| closing date | Date | Normal |  |  |  |
| open level | Number | Normal |  |  |  |
| closing level | Number | Normal |  |  |  |
| Open. Floor | Text | Normal |  |  |  |
| Clos. Floor | Text | Normal |  |  |  |
| Length | Text | Normal |  |  |  |
| Width | Text | Normal |  |  |  |
| Depth | Text | Normal |  |  |  |
| Diameter | Text | Normal |  |  |  |
| Description | Text | Normal |  |  |  |
| Loci above | Text | Normal |  |  |  |
| Loci inside | Text | Normal |  |  |  |
| Adjoining Loci | Text | Normal |  |  |  |
| Intersects | Text | Normal |  |  |  |
| Intersected by | Text | Normal |  |  |  |
| Equals | Text | Normal |  |  |  |
| Period | Text | Normal |  |  |  |
| Stratum | Text | Normal |  |  |  |
| Phase | Text | Normal |  |  |  |
| Pic1 | Binary | Normal |  |  |  |
| Pic2 | Binary | Normal |  |  |  |
| Pic3 | Binary | Normal |  |  |  |
| ELEVATION1 | Number | Normal |  |  |  |
| ELEVATION2 | Number | Normal |  |  |  |
| ELEVATION3 | Number | Normal |  |  |  |
| ELEVATION4 | Number | Normal |  |  |  |
| ELEVATION5 | Number | Normal |  |  |  |
| WAS TAKEN | Text | Normal |  |  |  |
| WAS TAKEN2 | Text | Normal |  |  |  |
| WAS TAKEN3 | Text | Normal |  |  |  |
| WAS TAKEN4 | Text | Normal |  |  |  |
| WAS TAKEN5 | Text | Normal |  |  |  |
| PIC4 | Binary | Normal |  |  |  |
| CONTACT1 | Text | Normal |  |  |  |
| CONTACT2 | Text | Normal |  |  |  |
| CONTACT3 | Text | Normal |  |  |  |
| CONTACT4 | Text | Normal |  |  |  |
| GO UP | Text | Normal |  |  |  |
| FEATURE COMPLETE | Text | Normal | calc: "AZK/" & Season & "/" & AREA1 & "/" & "F"& Feature No |  |  |
| Loci Below | Text | Normal |  |  |  |
| Abuts | Text | Normal |  |  |  |
| Abutted by | Text | Normal |  |  |  |
| Bonds with | Text | Normal |  |  |  |
| Adjoining Features | Text | Normal |  |  |  |
| STATUS | Text | Normal |  |  |  |
| MATERIAL | Text | Normal |  |  |  |
| FOUNDATIONS | Text | Normal |  |  |  |
| BINDING | Text | Normal |  |  |  |
| COURSE_MAX | Text | Normal |  |  |  |
| COURSE_MIN | Text | Normal |  |  |  |
| STONE SIZE | Text | Normal |  |  |  |
| STONE HIGHT | Text | Normal |  |  |  |
| Deliniation | Text | Normal |  |  |  |
| AREA1 | Text | Normal | const=E1 | NotEmpty |  |
| AAEMPTY | Text | Normal |  |  |  |
| Relevant for Report 1 | Text | Normal |  |  |  |
| Type of floor | Text | Normal |  |  |  |
| Final feature | Text | Normal |  |  |  |
| Type of pit | Text | Normal |  |  |  |
| Short description | Text | Normal |  |  |  |
| Construction Phase | Text | Normal |  |  |  |
| ORIGINAL PHASE | Text | Normal | no-edit |  |  |

## Archaeological  (records: 0)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Find No | Number | Normal |  |  |  |
| Area | Text | Normal |  |  |  |
| Phase | Text | Normal |  |  |  |
| Locus | Text | Normal |  |  |  |
| CONTEXT | Text | Normal |  |  |  |
| Basket | Text | Normal |  |  |  |
| Period | Text | Normal |  |  |  |
| species | Text | Normal |  |  |  |
| element | Text | Normal |  |  |  |
| sub.element | Text | Normal |  |  |  |
| side | Text | Normal |  |  |  |
| complete | Text | Normal |  |  |  |
| pr. | Text | Normal |  |  |  |
| pr.sh. | Text | Normal |  |  |  |
| sh | Text | Normal |  |  |  |
| di.sh. | Text | Normal |  |  |  |
| di | Text | Normal |  |  |  |
| fused.unfused | Text | Normal |  |  |  |
| burned | Text | Normal |  |  |  |
| human modification | Text | Normal |  |  |  |
| animal activity | Text | Normal |  |  |  |
| Weathering | Text | Normal |  |  |  |
| Pathology | Text | Normal |  |  |  |
| COmments | Text | Normal |  |  |  |
| Tooth Wear | Text | Normal |  |  |  |
| Square | Number | Normal |  |  |  |

## Picture Album  (records: 0)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Contact | Text | Calculated |  |  | Substitute ( GetValue ( Photo ; 1 ) ; "remote:" ; "" ) |
| Area | Text | Normal |  |  |  |
| Season | Text | Normal |  |  |  |
| Locus 1 | Text | Normal |  |  |  |
| Locus 2 | Text | Normal |  |  |  |
| Locus 3 | Text | Normal |  |  |  |
| Locus 4 | Text | Normal |  |  |  |
| Locus 5 | Text | Normal |  |  |  |
| Feature 1 | Text | Normal |  |  |  |
| Feature 2 | Text | Normal |  |  |  |
| Feature 3 | Text | Normal |  |  |  |
| Feature 4 | Text | Normal |  |  |  |
| Feature 5 | Text | Normal |  |  |  |
| Location | Text | Calculated |  |  | Substitute ( GetValue ( Photo ; 2 ) ; "remotewin:" ; "" ) |
| Comments | Text | Normal |  |  |  |
| Photo | Binary | Normal |  |  |  |

## Type  (records: 66)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Type | Text | Normal |  |  |  |
| Period | Text | Normal |  |  |  |
| Base | Text | Normal |  |  |  |
| Body | Text | Normal |  |  |  |
| Decoration | Text | Normal |  |  |  |
| Fabric | Text | Normal |  |  |  |
| Handle | Text | Normal |  |  |  |
| Rim | Text | Normal |  |  |  |
| Slipped | Text | Normal |  |  |  |
| References | Text | Normal |  |  |  |
| Drawing | Binary | Normal |  |  |  |
| Picture | Binary | Normal |  |  |  |
| Burnished | Text | Normal |  |  |  |
| List of vessels | Text | Normal |  |  |  |
| Description | Text | Normal |  |  |  |
| Measurements | Text | Normal |  |  |  |
| Class | Text | Normal |  |  |  |
| General type | Text | Normal |  |  |  |
| Sub type | Text | Normal |  |  |  |
| Sub sub type | Text | Normal |  |  |  |
| Main feature | Text | Normal |  |  |  |
| If special for type | Text | Normal |  |  |  |

## Archaeobotany  (records: 18)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Item # | Number | Normal | calc: Basket; no-edit |  |  |
| Area | Text | Normal | lookup Daily Baskets List::AREA1 |  |  |
| Basket | Number | Normal |  |  |  |
| Phase | Text | Normal | lookup Locus::Phase |  |  |
| Locus | Text | Normal | lookup Daily Baskets List::Locus number |  |  |
| Context | Text | Normal | lookup Locus::Type |  |  |
| Square | Text | Normal | lookup Daily Baskets List::SQUARE |  |  |
| Period | Text | Normal | lookup Locus::Period |  |  |
| Type | Text | Normal |  |  |  |
| Species | Text | Normal |  |  |  |
| Element | Text | Normal |  |  |  |
| Subelement | Text | Normal |  |  |  |
| Measurments | Text | Normal |  |  |  |
| C14 relevant | Text | Normal |  |  |  |
| C14 results | Text | Normal |  |  |  |
| Pictures | Binary | Normal |  |  |  |
| ARCHAEOBOTANICAL FINDS | Text | Normal |  |  |  |
| Picture2 | Binary | Normal |  |  |  |
| Description | Text | Normal |  |  |  |
| # Picture 1 | Number | Normal |  |  |  |
| # Picture 2 | Number | Normal |  |  |  |

## Sherd counting  (records: 349)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Basket number | Number | Normal |  |  |  |
| Locus | Text | Normal | lookup Daily Baskets List 2::Locus number |  |  |
| Period I | Text | Normal |  |  |  |
| Period II | Text | Normal |  |  |  |
| Period III | Text | Normal |  |  |  |
| Period IV | Text | Normal |  |  |  |
| Period V | Text | Normal |  |  |  |
| BL | Number | Normal |  |  |  |
| KR | Number | Normal |  |  |  |
| CP | Number | Normal |  |  |  |
| JR | Number | Normal |  |  |  |
| JG | Number | Normal |  |  |  |
| JGL | Number | Normal |  |  |  |
| Misc | Number | Normal |  |  |  |
| Imp | Number | Normal |  |  |  |
| Unid | Number | Normal |  |  |  |
| BL2 | Number | Normal |  |  |  |
| CP2 | Number | Normal |  |  |  |
| Imp2 | Number | Normal |  |  |  |
| JG2 | Number | Normal |  |  |  |
| JGL2 | Number | Normal |  |  |  |
| JR2 | Number | Normal |  |  |  |
| KR2 | Number | Normal |  |  |  |
| Misc2 | Number | Normal |  |  |  |
| Unid2 | Number | Normal |  |  |  |
| BL3 | Number | Normal |  |  |  |
| BL4 | Number | Normal |  |  |  |
| BL5 | Number | Normal |  |  |  |
| CP3 | Number | Normal |  |  |  |
| CP4 | Number | Normal |  |  |  |
| CP5 | Number | Normal |  |  |  |
| Imp3 | Number | Normal |  |  |  |
| Imp4 | Number | Normal |  |  |  |
| Imp5 | Number | Normal |  |  |  |
| JG3 | Number | Normal |  |  |  |
| JG4 | Number | Normal |  |  |  |
| JG5 | Number | Normal |  |  |  |
| JGL3 | Number | Normal |  |  |  |
| JGL4 | Number | Normal |  |  |  |
| JGL5 | Number | Normal |  |  |  |
| JR3 | Number | Normal |  |  |  |
| JR4 | Number | Normal |  |  |  |
| JR5 | Number | Normal |  |  |  |
| KR3 | Number | Normal |  |  |  |
| KR4 | Number | Normal |  |  |  |
| KR5 | Number | Normal |  |  |  |
| Misc3 | Number | Normal |  |  |  |
| Misc4 | Number | Normal |  |  |  |
| Misc5 | Number | Normal |  |  |  |
| Unid3 | Number | Normal |  |  |  |
| Unid4 | Number | Normal |  |  |  |
| Unid5 | Number | Normal |  |  |  |
| Unidentified | Text | Normal |  |  |  |
| LP | Number | Normal |  |  |  |
| LP2 | Number | Normal |  |  |  |
| LP3 | Number | Normal |  |  |  |
| LP4 | Number | Normal |  |  |  |
| LP5 | Number | Normal |  |  |  |
| Comments | Text | Normal |  |  |  |
| BL6 | Number | Normal |  |  |  |
| BL7 | Number | Normal |  |  |  |
| BL8 | Number | Normal |  |  |  |
| BL9 | Number | Normal |  |  |  |
| BL10 | Number | Normal |  |  |  |
| BL11 | Number | Normal |  |  |  |
| BL12 | Number | Normal |  |  |  |
| BL13 | Number | Normal |  |  |  |
| BL14 | Number | Normal |  |  |  |
| BL15 | Number | Normal |  |  |  |
| BL17 | Number | Normal |  |  |  |
| BL18 | Number | Normal |  |  |  |
| BL19 | Number | Normal |  |  |  |
| BL20 | Number | Normal |  |  |  |
| BL21 | Number | Normal |  |  |  |
| BL22 | Number | Normal |  |  |  |
| BL23 | Number | Normal |  |  |  |
| BL24 | Number | Normal |  |  |  |
| BL25 | Number | Normal |  |  |  |
| BL26 | Number | Normal |  |  |  |
| BL27 | Number | Normal |  |  |  |
| BL28 | Number | Normal |  |  |  |
| BL29 | Number | Normal |  |  |  |
| BL30 | Number | Normal |  |  |  |
| BL31 | Number | Normal |  |  |  |
| BL32 | Number | Normal |  |  |  |
| Comments2 | Text | Normal |  |  |  |
| Comments3 | Text | Normal |  |  |  |
| Comments4 | Text | Normal |  |  |  |
| Comments5 | Text | Normal |  |  |  |
| Comments6 | Text | Normal |  |  |  |
| Comments7 | Text | Normal |  |  |  |
| Comments8 | Text | Normal |  |  |  |
| Comments9 | Text | Normal |  |  |  |
| CP6 | Number | Normal |  |  |  |
| CP7 | Number | Normal |  |  |  |
| CP8 | Number | Normal |  |  |  |
| CP9 | Number | Normal |  |  |  |
| CP10 | Number | Normal |  |  |  |
| CP11 | Number | Normal |  |  |  |
| CP12 | Number | Normal |  |  |  |
| CP13 | Number | Normal |  |  |  |
| CP14 | Number | Normal |  |  |  |
| CP15 | Number | Normal |  |  |  |
| CP16 | Number | Normal |  |  |  |
| CP17 | Number | Normal |  |  |  |
| CP18 | Number | Normal |  |  |  |
| CP19 | Number | Normal |  |  |  |
| CP21 | Number | Normal |  |  |  |
| CP22 | Number | Normal |  |  |  |
| CP23 | Number | Normal |  |  |  |
| CP24 | Number | Normal |  |  |  |
| CP25 | Number | Normal |  |  |  |
| CP26 | Number | Normal |  |  |  |
| CP27 | Number | Normal |  |  |  |
| CP28 | Number | Normal |  |  |  |
| CP29 | Number | Normal |  |  |  |
| CP30 | Number | Normal |  |  |  |
| CP31 | Number | Normal |  |  |  |
| CP32 | Number | Normal |  |  |  |
| Imp6 | Number | Normal |  |  |  |
| Imp7 | Number | Normal |  |  |  |
| Imp8 | Number | Normal |  |  |  |
| Imp9 | Number | Normal |  |  |  |
| Imp10 | Number | Normal |  |  |  |
| Imp11 | Number | Normal |  |  |  |
| Imp12 | Number | Normal |  |  |  |
| Imp13 | Number | Normal |  |  |  |
| Imp14 | Number | Normal |  |  |  |
| Imp15 | Number | Normal |  |  |  |
| Imp16 | Number | Normal |  |  |  |
| Imp17 | Number | Normal |  |  |  |
| Imp18 | Number | Normal |  |  |  |
| Imp19 | Number | Normal |  |  |  |
| Imp21 | Number | Normal |  |  |  |
| Imp22 | Number | Normal |  |  |  |
| Imp23 | Number | Normal |  |  |  |
| Imp24 | Number | Normal |  |  |  |
| Imp25 | Number | Normal |  |  |  |
| Imp26 | Number | Normal |  |  |  |
| Imp27 | Number | Normal |  |  |  |
| Imp28 | Number | Normal |  |  |  |
| Imp29 | Number | Normal |  |  |  |
| Imp30 | Number | Normal |  |  |  |
| Imp31 | Number | Normal |  |  |  |
| Imp32 | Number | Normal |  |  |  |
| JG6 | Number | Normal |  |  |  |
| JG7 | Number | Normal |  |  |  |
| JG8 | Number | Normal |  |  |  |
| JG9 | Number | Normal |  |  |  |
| JG10 | Number | Normal |  |  |  |
| JG11 | Number | Normal |  |  |  |
| JG12 | Number | Normal |  |  |  |
| JG13 | Number | Normal |  |  |  |
| JG14 | Number | Normal |  |  |  |
| JG15 | Number | Normal |  |  |  |
| JG16 | Number | Normal |  |  |  |
| JG17 | Number | Normal |  |  |  |
| JG18 | Number | Normal |  |  |  |
| JG19 | Number | Normal |  |  |  |
| JG20 | Number | Normal |  |  |  |
| JG21 | Number | Normal |  |  |  |
| JG22 | Number | Normal |  |  |  |
| JG23 | Number | Normal |  |  |  |
| JG24 | Number | Normal |  |  |  |
| JG25 | Number | Normal |  |  |  |
| JG26 | Number | Normal |  |  |  |
| JG27 | Number | Normal |  |  |  |
| JG28 | Number | Normal |  |  |  |
| JG29 | Number | Normal |  |  |  |
| JG30 | Number | Normal |  |  |  |
| JG32 | Number | Normal |  |  |  |
| JGL6 | Number | Normal |  |  |  |
| JGL7 | Number | Normal |  |  |  |
| JGL8 | Number | Normal |  |  |  |
| JGL9 | Number | Normal |  |  |  |
| JGL10 | Number | Normal |  |  |  |
| JGL11 | Number | Normal |  |  |  |
| JGL12 | Number | Normal |  |  |  |
| JGL13 | Number | Normal |  |  |  |
| JGL14 | Number | Normal |  |  |  |
| JGL15 | Number | Normal |  |  |  |
| JGL16 | Number | Normal |  |  |  |
| JGL17 | Number | Normal |  |  |  |
| JGL18 | Number | Normal |  |  |  |
| JGL19 | Number | Normal |  |  |  |
| JGL20 | Number | Normal |  |  |  |
| JGL21 | Number | Normal |  |  |  |
| JGL22 | Number | Normal |  |  |  |
| JGL23 | Number | Normal |  |  |  |
| JGL24 | Number | Normal |  |  |  |
| JGL25 | Number | Normal |  |  |  |
| JGL26 | Number | Normal |  |  |  |
| JGL27 | Number | Normal |  |  |  |
| JGL28 | Number | Normal |  |  |  |
| JGL29 | Number | Normal |  |  |  |
| JGL30 | Number | Normal |  |  |  |
| JGL31 | Number | Normal |  |  |  |
| JGL32 | Number | Normal |  |  |  |
| JR6 | Number | Normal |  |  |  |
| JR7 | Number | Normal |  |  |  |
| JR8 | Number | Normal |  |  |  |
| JR9 | Number | Normal |  |  |  |
| JR10 | Number | Normal |  |  |  |
| JR11 | Number | Normal |  |  |  |
| JR12 | Number | Normal |  |  |  |
| JR13 | Number | Normal |  |  |  |
| JR14 | Number | Normal |  |  |  |
| JR15 | Number | Normal |  |  |  |
| JR16 | Number | Normal |  |  |  |
| JR17 | Number | Normal |  |  |  |
| JR18 | Number | Normal |  |  |  |
| JR19 | Number | Normal |  |  |  |
| JR20 | Number | Normal |  |  |  |
| JR21 | Number | Normal |  |  |  |
| JR22 | Number | Normal |  |  |  |
| JR23 | Number | Normal |  |  |  |
| JR24 | Number | Normal |  |  |  |
| JR25 | Number | Normal |  |  |  |
| JR26 | Number | Normal |  |  |  |
| JR27 | Number | Normal |  |  |  |
| JR28 | Number | Normal |  |  |  |
| JR29 | Number | Normal |  |  |  |
| JR30 | Number | Normal |  |  |  |
| JR31 | Number | Normal |  |  |  |
| JR32 | Number | Normal |  |  |  |
| KR6 | Number | Normal |  |  |  |
| KR7 | Number | Normal |  |  |  |
| KR8 | Number | Normal |  |  |  |
| KR9 | Number | Normal |  |  |  |
| KR10 | Number | Normal |  |  |  |
| KR11 | Number | Normal |  |  |  |
| KR12 | Number | Normal |  |  |  |
| KR13 | Number | Normal |  |  |  |
| KR14 | Number | Normal |  |  |  |
| KR15 | Number | Normal |  |  |  |
| KR16 | Number | Normal |  |  |  |
| KR17 | Number | Normal |  |  |  |
| KR18 | Number | Normal |  |  |  |
| KR19 | Number | Normal |  |  |  |
| KR20 | Number | Normal |  |  |  |
| KR21 | Number | Normal |  |  |  |
| KR22 | Number | Normal |  |  |  |
| KR23 | Number | Normal |  |  |  |
| KR24 | Number | Normal |  |  |  |
| KR25 | Number | Normal |  |  |  |
| KR26 | Number | Normal |  |  |  |
| KR27 | Number | Normal |  |  |  |
| KR28 | Number | Normal |  |  |  |
| KR29 | Number | Normal |  |  |  |
| KR30 | Number | Normal |  |  |  |
| KR31 | Number | Normal |  |  |  |
| KR32 | Number | Normal |  |  |  |
| LP6 | Number | Normal |  |  |  |
| LP7 | Number | Normal |  |  |  |
| LP8 | Number | Normal |  |  |  |
| LP9 | Number | Normal |  |  |  |
| LP10 | Number | Normal |  |  |  |
| LP11 | Number | Normal |  |  |  |
| LP12 | Number | Normal |  |  |  |
| LP13 | Number | Normal |  |  |  |
| LP14 | Number | Normal |  |  |  |
| LP15 | Number | Normal |  |  |  |
| LP16 | Number | Normal |  |  |  |
| LP17 | Number | Normal |  |  |  |
| LP18 | Number | Normal |  |  |  |
| LP19 | Number | Normal |  |  |  |
| LP20 | Number | Normal |  |  |  |
| LP21 | Number | Normal |  |  |  |
| LP22 | Number | Normal |  |  |  |
| LP23 | Number | Normal |  |  |  |
| LP24 | Number | Normal |  |  |  |
| LP25 | Number | Normal |  |  |  |
| LP26 | Number | Normal |  |  |  |
| LP27 | Number | Normal |  |  |  |
| LP28 | Number | Normal |  |  |  |
| LP29 | Number | Normal |  |  |  |
| LP30 | Number | Normal |  |  |  |
| LP31 | Number | Normal |  |  |  |
| LP32 | Number | Normal |  |  |  |
| Misc6 | Number | Normal |  |  |  |
| Misc7 | Number | Normal |  |  |  |
| Misc8 | Number | Normal |  |  |  |
| Misc9 | Number | Normal |  |  |  |
| Misc10 | Number | Normal |  |  |  |
| Misc11 | Number | Normal |  |  |  |
| Misc12 | Number | Normal |  |  |  |
| Misc13 | Number | Normal |  |  |  |
| Misc14 | Number | Normal |  |  |  |
| Misc15 | Number | Normal |  |  |  |
| Misc16 | Number | Normal |  |  |  |
| Misc17 | Number | Normal |  |  |  |
| Misc18 | Number | Normal |  |  |  |
| Misc19 | Number | Normal |  |  |  |
| Misc20 | Number | Normal |  |  |  |
| Misc21 | Number | Normal |  |  |  |
| Misc22 | Number | Normal |  |  |  |
| Misc23 | Number | Normal |  |  |  |
| Misc24 | Number | Normal |  |  |  |
| Misc25 | Number | Normal |  |  |  |
| Misc26 | Number | Normal |  |  |  |
| Misc27 | Number | Normal |  |  |  |
| Misc28 | Number | Normal |  |  |  |
| Misc29 | Number | Normal |  |  |  |
| Misc30 | Number | Normal |  |  |  |
| Misc31 | Number | Normal |  |  |  |
| Misc32 | Number | Normal |  |  |  |
| Unid6 | Number | Normal |  |  |  |
| Unid7 | Number | Normal |  |  |  |
| Unid8 | Number | Normal |  |  |  |
| Unid9 | Number | Normal |  |  |  |
| Unid10 | Number | Normal |  |  |  |
| Unid11 | Number | Normal |  |  |  |
| Unid12 | Number | Normal |  |  |  |
| Unid13 | Number | Normal |  |  |  |
| Unid14 | Number | Normal |  |  |  |
| Unid15 | Number | Normal |  |  |  |
| Unid16 | Number | Normal |  |  |  |
| Unid17 | Number | Normal |  |  |  |
| Unid18 | Number | Normal |  |  |  |
| Unid19 | Number | Normal |  |  |  |
| Unid20 | Number | Normal |  |  |  |
| Unid21 | Number | Normal |  |  |  |
| Unid22 | Number | Normal |  |  |  |
| Unid23 | Number | Normal |  |  |  |
| Unid24 | Number | Normal |  |  |  |
| Unid25 | Number | Normal |  |  |  |
| Unid26 | Number | Normal |  |  |  |
| Unid27 | Number | Normal |  |  |  |
| Unid28 | Number | Normal |  |  |  |
| Unid29 | Number | Normal |  |  |  |
| Unid30 | Number | Normal |  |  |  |
| Unid31 | Number | Normal |  |  |  |
| Unid32 | Number | Normal |  |  |  |
| Unidentified2 | Text | Normal |  |  |  |
| Unidentified3 | Text | Normal |  |  |  |
| Unidentified4 | Text | Normal |  |  |  |
| Unidentified5 | Text | Normal |  |  |  |
| Unidentified6 | Text | Normal |  |  |  |
| Unidentified7 | Text | Normal |  |  |  |
| Unidentified8 | Text | Normal |  |  |  |
| Basket number2 | Number | Normal |  |  |  |
| Basket number3 | Number | Normal |  |  |  |
| Basket number4 | Number | Normal |  |  |  |
| Basket number5 | Number | Normal |  |  |  |
| Basket number6 | Number | Normal |  |  |  |
| Basket number7 | Number | Normal |  |  |  |
| Basket number8 | Number | Normal |  |  |  |
| BL16 | Text | Normal |  |  |  |
| BL33 | Number | Normal |  |  |  |
| BL34 | Number | Normal |  |  |  |
| BL35 | Number | Normal |  |  |  |
| BL36 | Number | Normal |  |  |  |
| CP33 | Number | Normal |  |  |  |
| CP34 | Number | Normal |  |  |  |
| CP35 | Number | Normal |  |  |  |
| CP36 | Number | Normal |  |  |  |
| Imp33 | Number | Normal |  |  |  |
| Imp34 | Number | Normal |  |  |  |
| Imp35 | Number | Normal |  |  |  |
| Imp36 | Number | Normal |  |  |  |
| JG33 | Number | Normal |  |  |  |
| JG34 | Number | Normal |  |  |  |
| JG35 | Number | Normal |  |  |  |
| JG36 | Number | Normal |  |  |  |
| JGL33 | Number | Normal |  |  |  |
| JGL34 | Number | Normal |  |  |  |
| JGL35 | Number | Normal |  |  |  |
| JGL36 | Number | Normal |  |  |  |
| JR33 | Number | Normal |  |  |  |
| JR34 | Number | Normal |  |  |  |
| JR35 | Number | Normal |  |  |  |
| JR36 | Number | Normal |  |  |  |
| KR33 | Number | Normal |  |  |  |
| KR34 | Number | Normal |  |  |  |
| KR35 | Number | Normal |  |  |  |
| KR36 | Number | Normal |  |  |  |
| LP33 | Number | Normal |  |  |  |
| LP34 | Number | Normal |  |  |  |
| LP35 | Number | Normal |  |  |  |
| LP36 | Number | Normal |  |  |  |
| Misc33 | Number | Normal |  |  |  |
| Misc34 | Number | Normal |  |  |  |
| Misc35 | Number | Normal |  |  |  |
| Misc36 | Number | Normal |  |  |  |
| Unid33 | Number | Normal |  |  |  |
| Unid34 | Number | Normal |  |  |  |
| Unid35 | Number | Normal |  |  |  |
| Unid36 | Number | Normal |  |  |  |
| Area | Text | Normal |  |  |  |
| PeriodIBLtotal | Number | Calculated |  |  | BL + BL10+BL14+BL18+BL22+BL26+BL30+BL33 |
| PeriodIIBLtotal | Number | Calculated |  |  | BL2 + BL12 + BL15 + BL19 + BL23 + BL27 + BL31 + BL34 |
| PeriodIIIBLtotal | Number | Calculated |  |  | BL3 + BL11 + BL16 + BL20 + BL24 + BL28 + BL32 + BL35 |
| PeriodIVBLtotal | Number | Calculated |  |  | BL4 + BL13 + BL17 + BL21 + BL25 + BL29 + BL5 + BL36 |
| PeriodIKRtotal | Number | Calculated |  |  | KR + KR10 + KR14 + KR18 + KR22 + KR26 + KR30 + KR33 |
| PeriodIIKRtotal | Number | Calculated |  |  | KR2  + KR11 + KR15 + KR19 + KR23 + KR27 + KR31 + KR34 |
| PeriodIIIKRtotal | Number | Calculated |  |  | KR3 + KR12 + KR16 + KR20 + KR24 + KR28 + KR32 + KR35 |
| PeriodIVKRtotal | Number | Calculated |  |  | KR4 + KR13 + KR17 + KR21 + KR25 + KR29 + KR5 + KR36 |
| PeriodICPtotal | Number | Calculated |  |  | CP+CP5+CP14+CP18+CP22+CP26+CP30+CP33 |
| PeriodIICPtotal | Number | Calculated |  |  | CP2+CP6+CP15+CP19+CP23+CP27+CP31+CP34 |
| PeriodIIICPtotal | Number | Calculated |  |  | CP3+CP7+CP16+CP13+CP24+CP28+CP32+CP35 |
| PeriodIVCPtotal | Number | Calculated |  |  | CP4+CP8+CP17+CP21+CP25+CP29+CP10+CP36 |
| PeriodIJRtotal | Number | Calculated |  |  | JR+JR5+JR14+JR18+JR22+JR26+JR30+JR33 |
| PeriodIIJRtotal | Number | Calculated |  |  | JGL2+JGL6+JGL15+JGL19+JGL23+JGL27+JGL31+JGL34 |
| PeriodIIIJRtotal | Number | Calculated |  |  | JR3+JR7+JR16+JR20+JR24+JR28+JR32+JR35 |
| PeriodIVJRtotal | Number | Calculated |  |  | JR4+JR8+JR17+JR21+JR25+JR29+JR10+JR36 |
| PeriodIJGtotal | Number | Calculated |  |  | JG+JG5+JG14+JG18+JG22+JG26+JG30+JG33 |
| PeriodIIJGtotal | Number | Calculated |  |  | JG2+JG6+JG15+JG19+JG23+JG27+JG13+JG34 |
| PeriodIIIJGtotal | Number | Calculated |  |  | JG3+JG7+JG16+JG20+JG24+JG28+JG32+JG35 |
| PeriodIVJGtotal | Number | Calculated |  |  | JG4+JG8+JG17+JG21+JG25+JG29+JG10+JG36 |
| PeriodIJGLtotal | Number | Calculated |  |  | JGL+JGL5+JGL14+JGL18+JGL22+JGL26+JGL30+JGL33 |
| PeriodIIJGLtotal | Number | Calculated |  |  | JR2+JR6+JR15+JR19+JR23+JR27+JR31+JR34 |
| PeriodIIIJGLtotal | Number | Calculated |  |  | JGL3+JGL7+JGL16+JGL20+JGL24+JGL28+JGL32+JGL35 |
| PeriodIVJGLtotal | Number | Calculated |  |  | JGL4+JGL8+JGL17+JGL21+JGL25+JGL29+JGL10+JGL36 |
| PeriodILPtotal | Number | Calculated |  |  | LP+LP5+LP14+LP18+LP22+LP26+LP30+LP33 |
| PeriodIILPtotal | Number | Calculated |  |  | LP2+LP6+LP15+LP19+LP23+LP27+LP31+LP34 |
| PeriodIIILPtotal | Number | Calculated |  |  | LP3+LP7+LP16+LP20+LP24+LP28+LP32+LP35 |
| PeriodIVLPtotal | Number | Calculated |  |  | LP4+LP8+LP17+LP21+LP25+LP29+LP10+LP36 |
| PeriodIIMPtotal | Number | Calculated |  |  | Imp+Imp5+Imp14+Imp18+Imp22+Imp26+Imp30+Imp33 |
| PeriodIIIMPtotal | Number | Calculated |  |  | Imp2+Imp6+Imp15+Imp19+Imp23+Imp27+Imp31+Imp34 |
| PeriodIIIIMPtotal | Number | Calculated |  |  | Imp3+Imp7+Imp16+Imp13+Imp24+Imp28+Imp32+Imp35 |
| PeriodIVIMPtotal | Number | Calculated |  |  | Imp4+Imp8+Imp17+Imp21+Imp25+Imp29+Imp10+Imp36 |
| PeriodItotal | Number | Calculated |  |  | PeriodIBLtotal+PeriodICPtotal+PeriodIJGLtotal+PeriodIJGtotal+PeriodIJRtotal+PeriodIKRtotal+PeriodILPtotal+Misc+Unid+Misc5+Misc14+Misc18+Misc22+Misc26+Misc30+Misc33+Unid5+Unid14+Unid18+Unid22+Unid26+U… |
| PeriodIItotal | Number | Calculated |  |  | PeriodIIBLtotal+PeriodIICPtotal+PeriodIIJGLtotal+PeriodIIJGtotal+PeriodIIJRtotal+PeriodIIKRtotal+PeriodIILPtotal+Misc2+Unid2+Misc6+Misc15+Misc19+Misc23+Misc27+Misc31+Misc34+Unid6+Unid15+Unid19+Unid23… |
| PeriodIIItotal | Number | Calculated |  |  | PeriodIIIBLtotal+PeriodIIICPtotal+PeriodIIIJGLtotal+PeriodIIIJGtotal+PeriodIIIJRtotal+PeriodIIIKRtotal+PeriodIIILPtotal+Misc3+Unid3+Misc7+Misc16+Misc20+Misc24+Misc28+Misc32+Misc35+Unid7+Unid16+Unid20… |
| PeriodIVtotal | Number | Calculated |  |  | PeriodIVBLtotal+PeriodIVCPtotal+PeriodIVJGLtotal+PeriodIVJGtotal+PeriodIVJRtotal+PeriodIVKRtotal+PeriodIVLPtotal+Misc4+Unid4+Misc8+Misc17+Misc21+Misc25+Misc29+Misc10+Misc36+Unid8+Unid17+Unid21+Unid25… |
| Phase | Text | Normal |  |  |  |

## Recovered Library  (records: 5)

| field | type | kind | auto-enter | validation | calc / comment |
|---|---|---|---|---|---|
| Recovered Blob | Binary | Normal |  |  |  |
| From Table | Text | Normal |  |  |  |

# Table occurrences (TO -> base table)

- Daily Baskets List 4 -> Daily Baskets List
- Archaeobotany -> Archaeobotany
- Daily Baskets List -> Daily Baskets List
- Object -> Object
- Daily Baskets List 3 -> Daily Baskets List
- Daily Baskets List 2 -> Daily Baskets List
- Type -> Type
- Locus 7 -> Locus
- Locus -> Locus
- Sherd counting -> Sherd counting
- Picture Album -> Picture Album
- Wall -> Wall
- Locus 6 -> Locus
- Feature 2 -> Feature
- Feature 3 -> Feature
- Object 2 -> Object
- Feature 5 -> Feature
- Feature 4 -> Feature
- Picture Album 2 -> Picture Album
- Archaeological -> Archaeological
- Feature -> Feature
- Locus 2 -> Locus
- Picture Album 3 -> Picture Album
- Locus 5 -> Locus
- Picture Album 5 -> Picture Album
- Picture Album 6 -> Picture Album
- Locus 4 -> Locus
- Locus 3 -> Locus
- Picture Album 4 -> Picture Album
- Recovered Library -> Recovered Library

# Relationships

- **Locus** ↔ **Feature**: Locus::LOCUS COMPLETE Equal Feature::Dug as Locus
- **Daily Baskets List** ↔ **Locus**: Daily Baskets List::Locus number Equal Locus::LOCUS COMPLETE AND Daily Baskets List::AREA1 Equal Locus::AREA1
- **Archaeological** ↔ **Locus**: Archaeological::Locus Equal Locus::LOCUS COMPLETE
- **Object** ↔ **Daily Baskets List**: Object::Basket Number Equal Daily Baskets List::Basket Number
- **Locus** ↔ **Picture Album**: Locus::LOCUS COMPLETE Equal Picture Album::Locus 1
- **Feature** ↔ **Picture Album 2**: Feature::FEATURE COMPLETE Equal Picture Album 2::Feature 1
- **Feature 2** ↔ **Picture Album 2**: Feature 2::FEATURE COMPLETE Equal Picture Album 2::Feature 2
- **Feature 3** ↔ **Picture Album 2**: Feature 3::FEATURE COMPLETE Equal Picture Album 2::Feature 3
- **Feature 4** ↔ **Picture Album 2**: Feature 4::FEATURE COMPLETE Equal Picture Album 2::Feature 4
- **Feature 5** ↔ **Picture Album 2**: Feature 5::FEATURE COMPLETE Equal Picture Album 2::Feature 5
- **Picture Album 3** ↔ **Locus 2**: Picture Album 3::Locus 2 Equal Locus 2::LOCUS COMPLETE
- **Picture Album 4** ↔ **Locus 3**: Picture Album 4::Locus 3 Equal Locus 3::LOCUS COMPLETE
- **Picture Album 5** ↔ **Locus 4**: Picture Album 5::Locus 4 Equal Locus 4::LOCUS COMPLETE
- **Picture Album 6** ↔ **Locus 5**: Picture Album 6::Locus 5 Equal Locus 5::LOCUS COMPLETE
- **Archaeobotany** ↔ **Daily Baskets List**: Archaeobotany::Basket Equal Daily Baskets List::Basket Number
- **Archaeobotany** ↔ **Locus 6**: Archaeobotany::Locus Equal Locus 6::LOCUS COMPLETE
- **Sherd counting** ↔ **Locus 7**: Sherd counting::Locus Equal Locus 7::LOCUS COMPLETE
- **Sherd counting** ↔ **Daily Baskets List 2**: Sherd counting::Basket number Equal Daily Baskets List 2::Basket Number
- **Sherd counting** ↔ **Object 2**: Sherd counting::Locus Equal Object 2::Locus
- **Locus** ↔ **Locus 7**: Locus::LOCUS COMPLETE Equal Locus 7::LOCUS COMPLETE
- **Object** ↔ **Type**: Object::Type Equal Type::Type
- **Daily Baskets List** ↔ **Daily Baskets List 3**: Daily Baskets List::Related Pottery Basket Equal Daily Baskets List 3::Basket Number
- **Daily Baskets List** ↔ **Daily Baskets List 4**: Daily Baskets List::Basket Number Equal Daily Baskets List 4::Related Pottery Basket

# Value lists

- **Area List** (custom, 18): S1, S2, S3, S4, T1, T2, T3, T4, T5, W1, W2, W3, H, E1, E3, N1, A1, G1
- **Architectural type** (custom, 20): wall, room, court, pavement, floor, make-up of floor, foundation trench, granery (silo), quarry, channel, pool, burial, shaft, pit, tabun, hearth, unclassified, undifined, fill, Robber trench
- **Artifacts** (custom, 71): Architecture element, Amphora, Arrow head, sling stone, basin, bead, blade, bone vessel, bottle, Bowl, seal, cup , brick, Bulla, earring, button, Capital, cassarol, chancel screen, chalice, Coin, Cooking pot, comb, Cosmetic spoon, Grinding stone, fibulla, Figurine, flask, Fossil, handle, iron weight, Jar, jar lid, jewelry, Jug, Juglet, Krater, Lamp, Lid, nail … (+31)
- **Binding** (custom, 3): beton, no binding material, cement
- **Complex** (custom, 17): Dwelling, Warehouse, Cemetery, Paved Court, Open Ground, Street, Agricultural Terraces, Unclassified, Undefined, Fortification, Glacis, Building W1/F618, Potter's Workshop, Building, Building W1/692, Room W1/F690, Room W1/F691
- **Content list** (custom, 21): Pottery, Artifact, Bones, Glass, Soil Sample, Flint, Charcoal, Coin, Stone, Shell, Iron, Sifting, Bead, Stamp Impression, Metal, Seed, Pit, Organic material, Human bones, Slag, scarab
- **Location of object** (custom, 9): Liora Office, Oded Office, photographer, Itamar, painting, jerusalem university, area, Other, pool store RR
- **wall_material** (custom, 4): stone, mud bricks, limestone, chalk
- **Mesures** (custom, 3): cm, mm, m
- **Object Material** (custom, 16): AE, Clay, Glass, gold, Iron, lead, Stone, bone, bronze, mother of pearl, pb, faince, metal, silver, copper, Chalk
- **Orientation** (custom, 8): north, south, east, west, north-east, north-west, south-east, south-west
- **Period list** (custom, 38): EB, EBII, EBIII, IB, MB, LB, LB I, LB IIa, LB IIb, LB III, IA, IA-II, IA IIa, IA IIb, IA IIc, IA IIa-b, IA IIb-c, Persian, Late persian, Persian/Hellenistic, Early Hellenistic, Hellenistic, Hasmonean, Early Roman, Roman, Late Roman, Byz, Late Byz-Umayyad, Muslim, Abbasid, Mix, Other, unknown, modern, from byz to modern, from IA to ?, Late Byz-Early Muslim, Ottoman
- **Status** (custom, 4): +, --, R, W
- **Type of Feature** (custom, 39): Basin, Beams, Bedrock carved, Bedrock flattened, Bench, Burial, Cave, Channel, Cistern, Column base, Cup mark, Door socket, Floor, Foundation trench, Glacis, Installation, Living surface, Mudbrick construction, Pillar, Pit, Platform, Robbers trench, Shaft, Siege ramp, Silo, Stairs, Stone Quarry, Stone topping, Tabun, Terrace wall, Threshhold, Tower, Trench, Trough, Tunnel, Wall, Winepress, Building, Room
- **Type_of_object** (custom, 20): Ash layer, Accumulation, Brick material, Cancelled, Collapse, Destruction debris, Dismantling of floor, Dismantling of feature, Dismantling of wall, Excavation dump, Fill, Fill below floor, Fill in installation, Fill in foundation trench , Floor make-up, Garbage dump, Mixed debris, Remains on floor, Stone pile, Top soil
- **Unit** (custom, 14): Room, Court, Installation, Tomb, Terrace, Open Ground, Unclassified, Undefined, Tower, Chamber/Entrance, Buttress wall, Stone wall, Mudbrick wall, Revetment wall
- **Tag** (custom, 6): Loci, Wall, People, Finds, General, Square
- **Codes of ceramic objects** (custom, 9): Bl (Bowl), Kr (Krater), Ch (Chalise), Cp (Cooking Pot), Ju (Jug), Jt (Juglet), Sj (Store Jar), L (Lame), St (Stand)
- **lists of objects** (custom, 6): Metal, Ceramic, Stamps, Glass, Coin, Stone
- **year** (custom, 2): 12, 13
- **context** (custom, 2): A (arcitectural), F (finds)
- **Object** (custom, 142): Alabaster vessel, Amphoriskos, Amulet, Architctural element, Arrow head, Attic vessel, Axe head, Baking tray, Base, Basin, Bead, Blade, Bone object, Bone flute, Bottle, Bowl, Bracelet, Brazier, Brick, Bronze plaque, Bronze head pin, Bullea, Button, Chalice, Clay object, Cosmetic spoon, Cup, Cup and saucer, Coin, Cooking pot, Cooking Jug, Cylindrical vessel, Door socket, Earring, Egyptian blue, Fiance object, Fiance vessel, Fibula, Figurine, Flask … (+102)
- **LOCUS Activity** (custom, 3): Active, Suspended, Closed
- **Types** (custom, 87): Amun, Bes, BL1, BL101a, BL101b, BL101c, BL102a, BL102bI, BL102bII, BL102bIII, BL102cI, BL102cII, BL1a, BL1b, BL2, BL2a, BL2b, BL2c, BL3, BL4, BL5, BL6, BL7, BL8, CH101, CH102, Concentric, CP101, Egyptian, HM1, HM2, HM3, HMCP1, HMCP2, HMCP3, HMJ1, HMJ2, HMJ3, HMJ4, HMJ5 … (+47)
- **YESNO** (custom, 2): YES, NO
- **Burnished** (custom, 3): NO, irregular, regular
- **Vessel class** (custom, 16): Bowl, Krater, Cooking pot, Chalice, Jar, Jug, Dipper juglet, Juglet, Goblet, Flask, Lamp, Stand, Miniature Vessel, Pyxis, Amulet, Scarab
- **Archbottype** (custom, 4): Seed, Pit, Wood, Other
- **Floor type** (custom, 5): packed earth , plaster, paved, mosiac, cobbled
- **General type** (custom, 22): AM, BL, BT, CH, CP, HM, HMJ, HMCP, HN, JG, JR, JT, JTD, KR, LP, MV, PL, PT, PX, SJ, ST, VAT
- **Pit type** (custom, 5): refuse, silo, favissa, storage, burial

# Layouts

## Data entry form  (TO: , width 608)
- objects: {'Text': 6, 'Rect': 1, 'Graphic': 3, 'GroupButton': 2, 'Field': 1}
- buttons: ?→Go to Layout
- fields: 

## Desktop / Desktop Main  (TO: , width 608)
- objects: {'Rect': 6, 'Text': 12, 'GroupButton': 10, 'Graphic': 3, 'Field': 1}
- buttons: LOCUS LOCUS→Go to Layout; DAILYBASKET DAILYBASKET→Go to Layout; FEATURE FEATURE→Go to Layout; OBJECT OBJECT→Go to Layout; ?→Go to Layout; ARCHAEOBOTANY ARCHAEOBOTANY→Go to Layout
- fields: 

## Desktop / Desktop Feature  (TO: Feature, width 1136)
- objects: {'GroupButton': 18, 'Text': 85, 'Oval': 1, 'RRect': 1, 'Rect': 20, 'Field': 69, 'Graphic': 4}
- buttons: ?→Go to Layout; ARCHAEOBOTANY ARCHAEOBOTANY→Go to Layout; >>> >>>→Go to Related Record; ?→Go to Field; GO UP GO UP→Go to Field; ?→New Record/Request
- fields: Feature::GO UP, Feature::Feature No, Feature::Square, Feature::STATUS, Feature::Dug as Locus, Feature::Complex[d1]{VL:Complex}, Feature::Unit[d1]{VL:Unit}, Feature::Type[d1]{VL:Type of Feature}, Feature::ELEVATION1, Feature::ELEVATION2, Feature::ELEVATION3, Feature::ELEVATION4, Feature::ELEVATION5, Feature::Length, Feature::Width, Feature::Depth, Feature::Diameter, Feature::WAS TAKEN, Feature::WAS TAKEN2, Feature::WAS TAKEN3, Feature::WAS TAKEN4, Feature::WAS TAKEN5, Feature::open date[d6], Feature::Loci above, Feature::Loci inside, Feature::Loci Below, Feature::Intersects, Feature::Intersected by, Feature::Abuts, Feature::Period, Feature::Stratum, Feature::Phase, Feature::Description, Feature::Pic1, Feature::CONTACT1, Feature::Pic2, Feature::CONTACT2, Feature::Pic3, Feature::CONTACT3, Feature::PIC4, Feature::CONTACT4, Feature::FEATURE COMPLETE, Feature::Abutted by, Feature::Adjoining Loci, Feature::Adjoining Features, Feature::Bonds with, Feature::Equals, Feature::Building Technique, Feature::MATERIAL, Feature::BINDING, Feature::FOUNDATIONS, Feature::Deliniation, Feature::COURSE_MIN, Feature::STONE SIZE, Feature::STONE HIGHT, Feature::COURSE_MAX, Feature::Season, Feature::AREA1[d1]{VL:Area List}, Feature::Type of floor[d4]{VL:Floor type}, Feature::Final feature, Feature::Relevant for Report 1[d3]{VL:YESNO}, Feature::Type of pit[d4]{VL:Pit type}, Feature::Short description, Feature::Construction Phase, Feature::ORIGINAL PHASE

## Desktop / Desktop Basket  (TO: Daily Baskets List, width 1036)
- objects: {'GroupButton': 17, 'Text': 52, 'Oval': 1, 'RRect': 1, 'Rect': 12, 'Field': 30, 'Portal': 2, 'Graphic': 4, 'Button': 2}
- portals: Object: Basket Number, Serial Number, Object, Located || Daily Baskets List 4: Basket Number, Content
- buttons: ?→Go to Layout; ARCHAEOBOTANY ARCHAEOBOTANY→Go to Layout; > >→Go to Related Record; ?→New Record/Request; > >→E3_Levels2 Copy; New Object New Object→NewObject; Sub Basket Sub Basket→BabyBasket Final Copy3
- fields: Daily Baskets List::Comment, Daily Baskets List::Basket Number, Object::Serial Number, Object::Object, Object::Located[d1]{VL:Location of object}, Daily Baskets List::from level, Daily Baskets List::Level, Daily Baskets List::Status[d1]{VL:Status}, Daily Baskets List::Period 1[d1]{VL:Period list}, Daily Baskets List::SQUARE, Daily Baskets List::Period 2[d1]{VL:Period list}, Daily Baskets List::date[d6], Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Quant g., Daily Baskets List::Quant. 1, Daily Baskets List::Quant.2, Daily Baskets List::Quant.3{VL:Period list}, Daily Baskets List::Locus number, Daily Baskets List::Period 3[d1]{VL:Period list}, Daily Baskets List::Northing{VL:Period list}, Daily Baskets List::Easting{VL:Period list}, Daily Baskets List::AREA1[d1]{VL:Area List}, Daily Baskets List::SEASON, Daily Baskets List::Quant.4{VL:Period list}, Daily Baskets List::Northing totalstation, Daily Baskets List::Easting totalstation, Daily Baskets List::Related Pottery Basket, Daily Baskets List 4::Basket Number, Daily Baskets List 4::Content

## Desktop / Desktop Locus  (TO: Locus, width 1300)
- objects: {'GroupButton': 24, 'Text': 92, 'Oval': 1, 'Rect': 23, 'Field': 69, 'Portal': 3, 'RRect': 1, 'Graphic': 4}
- portals: Object: Object, Basket Number, Serial Number || Daily Baskets List: Basket Number, Level, Content, Status, Comment, Related Pottery Basket || Archaeobotany: Basket, Type, Species
- buttons: ?→Go to Layout; > >→Go to Related Record; >> >>→Go to Related Record; GO UP GO UP→Go to Field; ?→Go to Field; ?→New Record/Request; ARCHAEOBOTANY ARCHAEOBOTANY→Go to Layout; Zoom in Zoom in→Set Zoom Level; Zoom out Zoom out→Set Zoom Level; Sherd counting Sherd counting→Go to Related Record
- fields: Locus::empty, Object::Object, Object::Basket Number, Object::Serial Number, Locus::Picture, Daily Baskets List::Basket Number, Daily Baskets List::Level, Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Status[d1]{VL:Status}, Daily Baskets List::Comment, Daily Baskets List::Related Pottery Basket, Locus::Plan, Locus::Description, Locus::Square, Locus::Status[d1]{VL:Status}, Locus::Type[d1]{VL:Type_of_object}, Locus::Period, Locus::Complex[d1]{VL:Complex}, Locus::Soil Type, Locus::Stratum, Locus::Unit[d1]{VL:Unit}, Locus::Context, Locus::Phase, Locus::Date Open[d6], Locus::Opening level, Locus::Date Close[d6], Locus::Closing level, Locus::East, Locus::West, Locus::North, Locus::South, Locus::Loci above, Locus::Loci below, Locus::Loci adjoining, Locus::Loci intersects, Locus::Loci intersected by, Locus::Loci equals, Locus::Picture 2, Locus::Picture 3, Locus::Picrure 4, Locus::CONTACT1, Locus::CONTACT2, Locus::CONTACT3, Locus::CONTACT4, Locus::Locus number, Locus::LOCUS COMPLETE, Locus::Season, Locus::AREA1[d1]{VL:Area List}, Archaeobotany::Basket, Archaeobotany::Type, Archaeobotany::Species, Locus::Relevant for Report 1[d3]{VL:YESNO}, Locus::Process of excavation, Locus::Final Locus, Locus::contemporary, Locus::Inclusions[d1], Locus::Quality[d1], Locus::Loci abutts, Locus::Loci abutted by, Locus::Short Description, Locus::Pottery[d3]{VL:YESNO}, Locus::Faunal[d3]{VL:YESNO}, Locus::Otherr, Locus::ORIGINAL PHASE, Locus::Comment for editing

## Desktop / Desktop Object  (TO: Object, width 1016)
- objects: {'GroupButton': 16, 'Text': 63, 'Oval': 1, 'RRect': 1, 'Rect': 11, 'Field': 75, 'Graphic': 3, 'Button': 1}
- buttons: ?→Go to Layout; ARCHAEOBOTANY ARCHAEOBOTANY→Go to Layout; > >→Go to Related Record; ?→Go to Field; GO UP GO UP→Go to Field; ?→New Record/Request; ?→Go to Related Record
- fields: Object::empty, Object::picture, Object::Object number, Object::Object[d1]{VL:Object}, Locus::Season, Daily Baskets List::Locus number, Object::Basket Number, Object::Serial Number, Object::Level, Object::Type[d1]{VL:Types}, Object::Period[d1]{VL:Period list}, Object::Stratum, Object::Diameter, Object::Width, Object::Length, Object::Weight, Object::Measure, Object::Measures Weight, Object::Material, Object::Material desc., Object::Object description, Object::Drawing, Object::picture2, Object::picture3, Object::CONTACT1, Object::CONTACT2, Object::CONTACT3, Object::CONTACT4, Daily Baskets List::Northing, Daily Baskets List::Easting, Daily Baskets List::AREA1, Locus::Phase, Object::Contact number, Object::Joining Bascket, Object::Level locus, Object::Level locus 2, Object::Level locus 6, Object::Level locus 5, Object::Level locus 4, Object::Level locus 3, Object::Level locus 7, Object::Level locus 8, Object::Joining Bascket 2, Object::Joining Bascket 4, Object::Joining Bascket 7, Object::Joining Bascket 8, Object::Joining Bascket 3, Object::Joining Bascket 5, Object::Joining Bascket 6, Object::Joining Bascket 9, Object::Joining Bascket 10, Object::Joining Bascket 11, Object::Joining Bascket 12, Object::Joining Bascket 13, Object::Level locus 9, Object::Level locus 11, Object::Level locus 12, Object::Level locus 13, Object::Level locus 10, Object::Relevant for spatial plan[d3]{VL:YESNO}, Object::Context, Object::Slipped[d3]{VL:YESNO}, Object::Burnished[d3]{VL:Burnished}, Object::Included in Azekah I[d3]{VL:YESNO}, Object::Drawn[d3]{VL:YESNO}, Object::Pictured[d3]{VL:YESNO}, Object::Location, Object::Field 106, Object::Taken to research[d3]{VL:YESNO}, Object::Taken to research, Object::Field 97

## Desktop / ArchaeZOOLOGY  (TO: Archaeological, width 706)
- objects: {'GroupButton': 10, 'Oval': 1, 'Text': 45, 'Rect': 4, 'Field': 26, 'Graphic': 3}
- buttons: ?→Go to Layout; > >→Go to Related Record; ?→New Record/Request
- fields: Archaeological::Area, Archaeological::Phase, Archaeological::Locus, Archaeological::CONTEXT, Archaeological::Basket, Archaeological::Period, Archaeological::species, Archaeological::element, Archaeological::sub.element, Archaeological::side, Archaeological::complete, Archaeological::pr., Archaeological::pr.sh., Archaeological::sh, Archaeological::di.sh., Archaeological::di, Archaeological::fused.unfused, Archaeological::burned, Archaeological::human modification, Archaeological::animal activity, Archaeological::Weathering, Archaeological::Pathology, Archaeological::COmments, Archaeological::Tooth Wear, Archaeological::Square, Archaeological::Find No

## Desktop / Desktop Archaeobotany  (TO: Archaeobotany, width 705)
- objects: {'RRect': 7, 'Rect': 2, 'Text': 30, 'Field': 20, 'Graphic': 1, 'GroupButton': 8}
- buttons: FEATURE FEATURE→Go to Layout; LOCUS LOCUS→Go to Layout; BASKET BASKET→Go to Layout; OBJECT OBJECT→Go to Layout; ARCHAEOZOOLOGY ARCHAEOZOOLOGY→Go to Layout; MAIN MAIN→Go to Layout; > >→Go to Related Record
- fields: Archaeobotany::Area, Archaeobotany::Basket, Archaeobotany::C14 relevant[d3]{VL:YESNO}, Archaeobotany::C14 results[d3]{VL:YESNO}, Archaeobotany::Context, Archaeobotany::Element, Archaeobotany::Item #, Archaeobotany::Locus, Archaeobotany::Measurments, Archaeobotany::Period, Archaeobotany::Phase, Archaeobotany::Pictures, Archaeobotany::Species, Archaeobotany::Square, Archaeobotany::Subelement, Archaeobotany::Type[d4]{VL:Archbottype}, Archaeobotany::Picture2, Archaeobotany::Description, Archaeobotany::# Picture 1, Archaeobotany::# Picture 2

## Desktop / Desktop List of Features  (TO: Feature, width 1118)
- objects: {'Field': 8, 'Text': 8, 'GroupButton': 2, 'Graphic': 2, 'Rect': 1}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Feature::Type[d1]{VL:Type of Feature}, Feature::ELEVATION1, Feature::ELEVATION2, Feature::open date[d6], Feature::Description, Feature::FEATURE COMPLETE, Feature::Deliniation, Feature::Square

## Desktop / Desktop List of Loci   (TO: Locus, width 1300)
- objects: {'Rect': 1, 'Field': 7, 'Text': 7, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Locus::Description, Locus::Square, Locus::Date Open[d6], Locus::Opening level, Locus::Date Close[d6], Locus::Closing level, Locus::LOCUS COMPLETE

## Desktop / Desktop List of Botany  (TO: Archaeobotany, width 621)
- objects: {'Rect': 1, 'Text': 7, 'Field': 7, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Archaeobotany::Basket, Archaeobotany::Area, Archaeobotany::Square, Archaeobotany::Locus, Archaeobotany::Phase, Archaeobotany::Species, Archaeobotany::Description

## Desktop / Desktop List of Baskets  (TO: Daily Baskets List, width 701)
- objects: {'Rect': 1, 'Field': 8, 'Text': 8, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Daily Baskets List::Comment, Daily Baskets List::from level, Daily Baskets List::Level, Daily Baskets List::SQUARE, Daily Baskets List::date[d6], Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Locus number, Daily Baskets List::Basket Number

## Desktop / Desktop Types  (TO: Type, width 1320)
- objects: {'Oval': 1, 'GroupButton': 10, 'Text': 38, 'Graphic': 12, 'Rect': 3, 'Field': 24, 'Portal': 1}
- portals: Object: Object number, Locus number, Slipped, Burnished
- buttons: ?→Go to Layout; > >→Go to Related Record; ?→New Record/Request
- fields: Type::Type{VL:General type}, Type::Period[d1]{VL:Period list}, Type::Base, Type::Body, Type::Decoration, Type::Fabric, Type::Handle, Type::Rim, Type::Slipped[d4]{VL:YESNO}, Type::References, Type::Drawing, Type::Picture, Type::Burnished[d4]{VL:Burnished}, Type::Description, Type::Measurements, Type::Class[d1]{VL:Vessel class}, Object::Object number, Daily Baskets List::Locus number, Object::Slipped[d1]{VL:YESNO}, Object::Burnished[d1]{VL:Burnished}, Type::General type[d1]{VL:General type}, Type::Main feature{VL:General type}, Type::Sub type{VL:General type}, Type::Sub sub type{VL:General type}

## Print for Report / PRINT Locus Card  (TO: Locus, width 847)
- objects: {'Rect': 10, 'Portal': 3, 'Field': 51, 'Text': 53, 'Line': 2, 'GroupButton': 2, 'Graphic': 2}
- portals: Object: Object, Material, Located, Basket Number, Serial Number || Daily Baskets List: Basket Number || Object: 
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Object::Object, Object::Material[d1]{VL:Object Material}, Object::Located[d1]{VL:Location of object}, Object::Basket Number, Object::Serial Number, Locus::Picture, Daily Baskets List::Basket Number, Locus::LOCUS COMPLETE, Locus::Plan, Locus::Description, Locus::Type, Locus::Complex, Locus::Square[d1]{VL:Type_of_object}, Locus::Status, Locus::Soil Type[d1]{VL:Complex}, Locus::Context, Locus::Period, Locus::Unit[d1]{VL:Unit}, Locus::Stratum, Locus::Phase, Locus::Date Open[d6], Locus::Opening level, Locus::Date Close[d6], Locus::Closing level, Locus::East, Locus::West, Locus::North, Locus::South, Locus::Loci above, Locus::Loci below, Locus::Loci adjoining, Locus::Loci intersects, Locus::Loci intersected by, Locus::Loci equals, Locus::Picture 2, Locus::Picture 3, Locus::Picrure 4, Locus::CONTACT1, Locus::CONTACT2, Locus::Season, Locus::Locus number, Locus::AREA1, Locus::Loci abutts, Locus::Loci abutted by, Locus::contemporary, Daily Baskets List::Level, Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Status[d1]{VL:Status}, Daily Baskets List::Comment

## Print for Report / PRINT Basket list  (TO: Daily Baskets List, width 701)
- objects: {'Field': 17, 'Text': 17, 'Line': 2, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print; ?→Go to Layout
- fields: Daily Baskets List::Comment, Daily Baskets List::from level, Daily Baskets List::Level, Daily Baskets List::Status[d1]{VL:Status}, Daily Baskets List::Period 2, Daily Baskets List::Period 1, Daily Baskets List::Period 3, Daily Baskets List::date[d6], Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Quant g., Daily Baskets List::Quant. 1, Daily Baskets List::Quant.2, Daily Baskets List::Quant.3{VL:Period list}, Daily Baskets List::Locus number, Daily Baskets List::Basket Number, Daily Baskets List::Period 4{VL:Period list}, Daily Baskets List::AREA1

## Print for Report / PRINT Object Card  (TO: Object, width 696)
- objects: {'Rect': 6, 'Field': 33, 'Text': 22, 'Line': 1, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Object::picture, Object::Object number, Object::Object[d1]{VL:Object}, Locus::Season, Locus::Locus number, Object::Basket Number, Object::Serial Number, Object::Level, Object::Type, Object::Period[d1]{VL:Period list}, Object::Stratum, Object::Diameter, Object::Width, Object::Length, Object::Weight, Object::Measure, Object::Measures Weight, Object::Material, Object::Material desc., Object::Joining Bascket, Object::Contact number, Object::Object description, Object::Drawing, Object::picture2, Object::picture3, Daily Baskets List::Northing, Daily Baskets List::Easting, Object::CONTACT1, Object::CONTACT4, Object::CONTACT3, Object::CONTACT2

## Print for Report / PRINT Feature Card  (TO: Feature, width 1118)
- objects: {'Rect': 8, 'Text': 49, 'Field': 51, 'Line': 1, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Feature::Square, Feature::STATUS, Feature::Dug as Locus, Feature::Complex[d1]{VL:Complex}, Feature::Unit[d1]{VL:Unit}, Feature::Type[d1]{VL:Type of Feature}, Feature::ELEVATION1, Feature::ELEVATION2, Feature::ELEVATION3, Feature::ELEVATION4, Feature::ELEVATION5, Feature::Length, Feature::Width, Feature::Depth, Feature::Diameter, Feature::WAS TAKEN, Feature::WAS TAKEN2, Feature::WAS TAKEN3, Feature::WAS TAKEN4, Feature::WAS TAKEN5, Feature::open date[d6], Feature::Loci above, Feature::Loci inside, Feature::Loci Below, Feature::Intersects, Feature::Intersected by, Feature::Abuts, Feature::Period, Feature::Stratum, Feature::Phase, Feature::Description, Feature::FEATURE COMPLETE, Feature::Abutted by, Feature::Adjoining Loci, Feature::Adjoining Features, Feature::Bonds with, Feature::Equals, Feature::Building Technique, Feature::MATERIAL, Feature::BINDING, Feature::FOUNDATIONS, Feature::Deliniation, Feature::COURSE_MIN, Feature::STONE SIZE, Feature::STONE HIGHT, Feature::COURSE_MAX, Feature::Season, Feature::AREA1, Feature::Pic1, Feature::Pic2, Feature::Pic3

## Print for Report / PRINT Type card  (TO: Type, width 612)
- objects: {'Rect': 6, 'Line': 1, 'Text': 9, 'Field': 12, 'Portal': 1}
- portals: Object: Object number, Locus number
- fields: Type::Type, Type::Period, Type::Class, Type::Burnished[d4]{VL:Burnished}, Type::Slipped[d4]{VL:YESNO}, Type::Decoration, Type::Fabric, Type::Description, Type::Drawing, Type::References, Object::Object number, Daily Baskets List::Locus number

## Print for Field use / FIELD List of Features  (TO: Feature, width 1118)
- objects: {'Rect': 10, 'Field': 9, 'Text': 9, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Feature::Type, Feature::ELEVATION1, Feature::ELEVATION2, Feature::open date, Feature::Description, Feature::FEATURE COMPLETE, Feature::Square, Feature::Relevant for Report 1, Feature::Phase

## Print for Field use / FIELD Feature Card  (TO: Feature, width 1118)
- objects: {'Rect': 10, 'Text': 50, 'Field': 48, 'Line': 1, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Feature::AAEMPTY, Feature::AAEMPTY[d1]{VL:Complex}, Feature::AAEMPTY[d1]{VL:Unit}, Feature::AAEMPTY[d1]{VL:Type of Feature}, Feature::AAEMPTY[d6]

## Print for Field use / FIELD List of Loci  (TO: Locus, width 1300)
- objects: {'Rect': 56, 'Field': 49, 'Text': 7, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Locus::Description, Locus::Square, Locus::Date Open[d6], Locus::Opening level, Locus::Date Close[d6], Locus::Closing level, Locus::Unit

## Print for Field use / FIELD Locus Card  (TO: Locus, width 847)
- objects: {'Rect': 40, 'Portal': 2, 'Field': 39, 'Text': 42, 'Line': 1, 'GroupButton': 2, 'Graphic': 2}
- portals: Object: Object, Material, Located, Basket Number, Serial Number || Daily Baskets List: Basket Number, Level, Content, Status, Comment
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Object::Object, Object::Material[d1]{VL:Object Material}, Object::Located[d1]{VL:Location of object}, Object::Basket Number, Object::Serial Number, Daily Baskets List::Basket Number, Daily Baskets List::Level, Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Status[d1]{VL:Status}, Daily Baskets List::Comment, Locus::Unit, Locus::Plan, Locus::Description, Locus::Type, Locus::Complex, Locus::Square[d1]{VL:Type_of_object}, Locus::Status, Locus::Soil Type[d1]{VL:Complex}, Locus::Context, Locus::Period, Locus::Unit[d1]{VL:Unit}, Locus::Stratum, Locus::Phase, Locus::Date Open[d6], Locus::Opening level, Locus::Date Close[d6], Locus::Closing level, Locus::East, Locus::West, Locus::North, Locus::South, Locus::Loci above, Locus::Loci below, Locus::Loci adjoining, Locus::Loci intersects, Locus::Loci intersected by, Locus::Loci equals

## Print for Field use / FIELD List of Baskets  (TO: Daily Baskets List, width 701)
- objects: {'Rect': 72, 'Field': 72, 'Text': 8, 'GroupButton': 2, 'Graphic': 2}
- buttons: ?→Print Setup; ?→Go to Layout
- fields: Daily Baskets List::Comment, Daily Baskets List::from level, Daily Baskets List::Level, Daily Baskets List::SQUARE, Daily Baskets List::date[d6], Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Quant g., Daily Baskets List::Basket Number

## iPad / iPad Main  (TO: , width 1023)
- objects: {'Text': 1, 'RRect': 1, 'Button': 4, 'Graphic': 2, 'GroupButton': 1, 'Field': 1}
- buttons: LOCUS LOCUS→Go to Layout; BASKET BASKET→Go to Layout; FEATURE FEATURE→Go to Layout; OBJECT OBJECT→Go to Layout; ?→Go to Layout
- fields: 

## iPad / iPad Feature  (TO: Feature, width 1023)
- objects: {'RRect': 7, 'Text': 55, 'GroupButton': 2, 'Graphic': 1, 'Field': 59, 'Rect': 1}
- buttons: ?→Go to Related Record
- fields: Feature::Feature No, Feature::FEATURE COMPLETE, Feature::Square, Feature::STATUS, Feature::Dug as Locus, Feature::Complex[d1]{VL:Complex}, Feature::Unit[d1]{VL:Unit}, Feature::Type[d1]{VL:Type of Feature}, Feature::ELEVATION1, Feature::ELEVATION2, Feature::ELEVATION3, Feature::ELEVATION4, Feature::ELEVATION5, Feature::Length, Feature::Width, Feature::Depth, Feature::Diameter, Feature::WAS TAKEN, Feature::WAS TAKEN2, Feature::WAS TAKEN3, Feature::WAS TAKEN4, Feature::WAS TAKEN5, Feature::open date[d6], Feature::Period, Feature::Stratum, Feature::Phase, Feature::Description, Feature::Building Technique, Feature::MATERIAL, Feature::BINDING, Feature::FOUNDATIONS, Feature::Deliniation, Feature::COURSE_MIN, Feature::STONE SIZE, Feature::STONE HIGHT, Feature::COURSE_MAX, Feature::Season, Feature::AREA1, Feature::Loci above, Feature::Loci inside, Feature::Loci Below, Feature::Intersects, Feature::Intersected by, Feature::Abuts, Feature::Abutted by, Feature::Adjoining Loci, Feature::Adjoining Features, Feature::Bonds with, Feature::Equals, Feature::Pic1, Feature::Pic2, Feature::Pic3, Feature::PIC4, Feature::CONTACT1, Feature::CONTACT2, Feature::CONTACT3, Feature::CONTACT4, Feature::Type of floor[d1]{VL:Floor type}, Feature::Type of pit[d1]{VL:Pit type}

## iPad / iPad List of Features  (TO: Feature, width 1023)
- objects: {'Rect': 3, 'Button': 4, 'Text': 10, 'Field': 9, 'GroupButton': 1}
- buttons: O O→Go to Layout; B B→Go to Layout; M M→Go to Layout; ?→Go to Related Record; L L→Go to Layout
- fields: Feature::Description, Feature::Type[d1]{VL:Type of Feature}, Feature::ELEVATION1, Feature::ELEVATION2, Feature::open date[d6], Feature::FEATURE COMPLETE, Feature::Deliniation, Feature::Square, Feature::Feature No

## iPad / iPad Locus  (TO: Locus, width 1023)
- objects: {'RRect': 6, 'Text': 50, 'GroupButton': 3, 'Graphic': 1, 'Field': 52, 'Portal': 2, 'Button': 1}
- portals: Daily Baskets List:  || Object: Object number, Object, Material, Located
- buttons: ?→Go to Related Record; B B→NewBasketFromLocus for IPAd
- fields: Locus::Picture, Locus::Plan, Locus::Description, Locus::Square, Locus::Status[d1]{VL:Status}, Locus::Type[d1]{VL:Type_of_object}, Locus::Period, Locus::Complex[d1]{VL:Complex}, Locus::Soil Type, Locus::Stratum, Locus::Unit[d1]{VL:Unit}, Locus::Context, Locus::Date Open[d6], Locus::Opening level, Locus::Date Close[d6], Locus::Closing level, Locus::East, Locus::West, Locus::North, Locus::South, Locus::Picture 2, Locus::Picture 3, Locus::Picrure 4, Locus::CONTACT1, Locus::CONTACT2, Locus::CONTACT3, Locus::CONTACT4, Locus::Locus number, Locus::LOCUS COMPLETE, Locus::Season, Locus::AREA1, Locus::Phase, Locus::Loci intersects[d1]{VL:Type_of_object}, Locus::Loci above, Locus::Loci intersected by[d1]{VL:Complex}, Locus::Loci below, Locus::Loci equals[d1]{VL:Unit}, Locus::Loci adjoining, Object::Object number, Object::Object, Object::Material, Object::Located, Locus::contemporary[d1]{VL:Unit}, Locus::Quality[d1], Daily Baskets List::Basket Number, Daily Baskets List::Level, Daily Baskets List::Content, Daily Baskets List::Status, Daily Baskets List::Comment, Locus::Loci abutts[d1]{VL:Unit}, Locus::Loci abutted by[d1]{VL:Unit}

## iPad / iPad List of Loci  (TO: Locus, width 1023)
- objects: {'Rect': 3, 'Button': 5, 'Text': 9, 'Field': 8, 'GroupButton': 1}
- buttons: O O→Go to Layout; ?→Go to Related Record; F F→Go to Layout; B B→Go to Layout; M M→Go to Layout; NB NB→NewBasketFromLocus for IPAd
- fields: Locus::Description, Locus::Opening level, Locus::Date Close, Locus::Square, Locus::Date Open[d6], Locus::Closing level{VL:Content list}, Locus::LOCUS COMPLETE, Locus::Locus number

## iPad / iPad Basket  (TO: Daily Baskets List, width 1026)
- objects: {'RRect': 4, 'Field': 30, 'Text': 33, 'GroupButton': 4, 'Graphic': 2, 'Portal': 2}
- portals: Object: Basket Number, Serial Number, Object, Material, Located || Daily Baskets List 4: Basket Number, Content, Comment, Related Pottery Basket
- buttons: ?→Go to Related Record
- fields: Daily Baskets List::Comment, Daily Baskets List::from level, Daily Baskets List::Level, Daily Baskets List::Status[d1]{VL:Status}, Daily Baskets List::Period 1[d1]{VL:Period list}, Daily Baskets List::SQUARE, Daily Baskets List::Period 2[d1]{VL:Period list}, Daily Baskets List::date[d6], Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Quant g., Daily Baskets List::Quant. 1, Daily Baskets List::Quant.2, Daily Baskets List::Quant.3{VL:Period list}, Daily Baskets List::Locus number, Daily Baskets List::Basket Number, Daily Baskets List::Period 3[d1]{VL:Period list}, Daily Baskets List::Northing{VL:Period list}, Daily Baskets List::Easting{VL:Period list}, Daily Baskets List::AREA1, Daily Baskets List::SEASON, Daily Baskets List::Quant.4{VL:Period list}, Object::Basket Number, Object::Serial Number, Object::Object, Object::Material, Object::Located, Daily Baskets List 4::Basket Number, Daily Baskets List 4::Content, Daily Baskets List 4::Comment, Daily Baskets List 4::Related Pottery Basket

## iPad / iPad List of Baskets  (TO: Daily Baskets List, width 1023)
- objects: {'GroupButton': 1, 'Rect': 3, 'Button': 4, 'Text': 9, 'Field': 8, 'Oval': 1}
- buttons: ?→Go to Related Record; L L→Go to Layout; O O→Go to Layout; F F→Go to Layout; M M→Go to Layout
- fields: Daily Baskets List::Comment, Daily Baskets List::from level, Daily Baskets List::Level, Daily Baskets List::SQUARE, Daily Baskets List::date[d6], Daily Baskets List::Content[d1]{VL:Content list}, Daily Baskets List::Locus number, Daily Baskets List::Basket Number

## iPad / iPad Object  (TO: Object, width 1023)
- objects: {'RRect': 4, 'Text': 26, 'GroupButton': 3, 'Graphic': 2, 'Field': 34}
- buttons: ?→Go to Related Record
- fields: Object::picture, Object::Object number, Object::Object[d1]{VL:Object}, Locus::Season, Locus::LOCUS COMPLETE, Object::Basket Number, Object::Serial Number, Object::Level, Object::Type, Object::Period[d1]{VL:Period list}, Object::Stratum, Object::Diameter, Object::Width, Object::Length, Object::Weight, Object::Measure, Object::Measures Weight, Object::Material, Object::Material desc., Object::Joining Bascket, Object::Contact number, Object::Object description, Object::Drawing, Object::picture2, Object::picture3, Object::CONTACT1, Object::CONTACT2, Object::CONTACT3, Object::CONTACT4, Daily Baskets List::Northing, Daily Baskets List::Easting, Daily Baskets List::AREA1

## iPad / iPad List of Objects  (TO: Object, width 1023)
- objects: {'Rect': 3, 'Text': 7, 'Field': 6, 'GroupButton': 1, 'Button': 4}
- buttons: ?→Go to Related Record; F F→Go to Layout; B B→Go to Layout; M M→Go to Layout; L L→Go to Layout
- fields: Object::Object description, Object::Type, Daily Baskets List::date, Object::Object[d6], Object::Material[d1]{VL:Content list}, Object::Object number

## Picture Album  (TO: Picture Album, width 798)
- objects: {'GroupButton': 9, 'Oval': 1, 'Text': 32, 'Rect': 2, 'Graphic': 3, 'Field': 15, 'Button': 10}
- buttons: ?→Go to Layout; ?→New Record/Request; 1 1→Go to Related Record; 2 2→Go to Related Record; > >→Go to Related Record
- fields: Picture Album::Photo, Picture Album::Area[d1]{VL:Area List}, Picture Album::Season[d1]{VL:year}, Picture Album::Contact, Picture Album::Comments, Picture Album::Locus 1, Picture Album::Locus 2, Picture Album::Locus 3, Picture Album::Locus 4, Picture Album::Locus 5, Picture Album::Feature 1, Picture Album::Feature 2, Picture Album::Feature 3, Picture Album::Feature 4, Picture Album::Feature 5

## Sherd counting  (TO: Sherd counting, width 1150)
- objects: {'RRect': 9, 'Rect': 3, 'Text': 103, 'Field': 387, 'Line': 14, 'GroupButton': 1}
- buttons: > >→Go to Related Record
- fields: Sherd counting::Basket number, Sherd counting::BL, Sherd counting::BL2, Sherd counting::BL3, Sherd counting::BL4, Sherd counting::CP, Sherd counting::CP2, Sherd counting::CP3, Sherd counting::CP4, Sherd counting::Imp, Sherd counting::Imp2, Sherd counting::Imp3, Sherd counting::Imp4, Sherd counting::JG, Sherd counting::JG2, Sherd counting::JG3, Sherd counting::JG4, Sherd counting::JGL, Sherd counting::JGL2, Sherd counting::JGL3, Sherd counting::JGL4, Sherd counting::JR, Sherd counting::JR2, Sherd counting::JR3, Sherd counting::JR4, Sherd counting::KR, Sherd counting::KR2, Sherd counting::KR3, Sherd counting::KR4, Sherd counting::Locus, Sherd counting::Misc, Sherd counting::Misc2, Sherd counting::Misc3, Sherd counting::Misc4, Sherd counting::Period I[d1]{VL:Period list}, Sherd counting::Period II[d1]{VL:Period list}, Sherd counting::Period III[d1]{VL:Period list}, Sherd counting::Period IV[d1]{VL:Period list}, Sherd counting::Unid, Sherd counting::Unid2, Sherd counting::Unid3, Sherd counting::Unid4, Sherd counting::Unidentified, Sherd counting::LP3, Sherd counting::LP4, Sherd counting::LP, Sherd counting::LP2, Sherd counting::Basket number2, Sherd counting::BL10, Sherd counting::BL12, Sherd counting::BL11, Sherd counting::BL13, Sherd counting::CP5, Sherd counting::CP6, Sherd counting::CP7, Sherd counting::CP8, Sherd counting::Imp5, Sherd counting::Imp6, Sherd counting::Imp7, Sherd counting::Imp8, Sherd counting::JG5, Sherd counting::JG6, Sherd counting::JG7, Sherd counting::JG8, Sherd counting::JGL5, Sherd counting::JGL6, Sherd counting::JGL7, Sherd counting::JGL8, Sherd counting::JR5, Sherd counting::JR6, Sherd counting::JR7, Sherd counting::JR8, Sherd counting::KR10, Sherd counting::KR11, Sherd counting::KR12, Sherd counting::KR13, Sherd counting::Misc5, Sherd counting::Misc6, Sherd counting::Misc7, Sherd counting::Misc8, Sherd counting::Unid5, Sherd counting::Unid6, Sherd counting::Unid7, Sherd counting::Unid8, Sherd counting::Unidentified2, Sherd counting::LP7, Sherd counting::LP8, Sherd counting::LP5, Sherd counting::LP6, Sherd counting::Basket number3, Sherd counting::BL14, Sherd counting::BL15, Sherd counting::BL16, Sherd counting::BL17, Sherd counting::CP14, Sherd counting::CP15, Sherd counting::CP16, Sherd counting::CP17, Sherd counting::Imp14, Sherd counting::Imp15, Sherd counting::Imp16, Sherd counting::Imp17, Sherd counting::JG14, Sherd counting::JG15, Sherd counting::JG16, Sherd counting::JG17, Sherd counting::JGL14, Sherd counting::JGL15, Sherd counting::JGL16, Sherd counting::JGL17, Sherd counting::JR14, Sherd counting::JR15, Sherd counting::JR16, Sherd counting::JR17, Sherd counting::KR14, Sherd counting::KR15, Sherd counting::KR16, Sherd counting::KR17, Sherd counting::Misc14, Sherd counting::Misc15, Sherd counting::Misc16, Sherd counting::Misc17, Sherd counting::Unid14, Sherd counting::Unid15, Sherd counting::Unid16, Sherd counting::Unid17, Sherd counting::Unidentified3, Sherd counting::LP16, Sherd counting::LP17, Sherd counting::LP14, Sherd counting::LP15, Sherd counting::Basket number4, Sherd counting::BL18, Sherd counting::BL19, Sherd counting::BL20, Sherd counting::BL21, Sherd counting::CP18, Sherd counting::CP19, Sherd counting::CP13, Sherd counting::CP21, Sherd counting::Imp18, Sherd counting::Imp19, Sherd counting::Imp13, Sherd counting::Imp21, Sherd counting::JG18, Sherd counting::JG19, Sherd counting::JG20, Sherd counting::JG21, Sherd counting::JGL18, Sherd counting::JGL19, Sherd counting::JGL20, Sherd counting::JGL21, Sherd counting::JR18, Sherd counting::JR19, Sherd counting::JR20, Sherd counting::JR21, Sherd counting::KR18, Sherd counting::KR19, Sherd counting::KR20, Sherd counting::KR21, Sherd counting::Misc18, Sherd counting::Misc19, Sherd counting::Misc20, Sherd counting::Misc21, Sherd counting::Unid18, Sherd counting::Unid19, Sherd counting::Unid20, Sherd counting::Unid21, Sherd counting::Unidentified4, Sherd counting::LP20, Sherd counting::LP21, Sherd counting::LP18, Sherd counting::LP19, Sherd counting::Basket number5, Sherd counting::BL22, Sherd counting::BL23, Sherd counting::BL24, Sherd counting::BL25, Sherd counting::CP22, Sherd counting::CP23, Sherd counting::CP24, Sherd counting::CP25, Sherd counting::Imp22, Sherd counting::Imp23, Sherd counting::Imp24, Sherd counting::Imp25, Sherd counting::JG22, Sherd counting::JG23, Sherd counting::JG24, Sherd counting::JG25, Sherd counting::JGL22, Sherd counting::JGL23, Sherd counting::JGL24, Sherd counting::JGL25, Sherd counting::JR22, Sherd counting::JR23, Sherd counting::JR24, Sherd counting::JR25, Sherd counting::KR22, Sherd counting::KR23, Sherd counting::KR24, Sherd counting::KR25, Sherd counting::Misc22, Sherd counting::Misc23, Sherd counting::Misc24, Sherd counting::Misc25, Sherd counting::Unid22, Sherd counting::Unid23, Sherd counting::Unid24, Sherd counting::Unid25, Sherd counting::Unidentified5, Sherd counting::LP24, Sherd counting::LP25, Sherd counting::LP22, Sherd counting::LP23, Sherd counting::Basket number6, Sherd counting::BL26, Sherd counting::BL27, Sherd counting::BL28, Sherd counting::BL29, Sherd counting::CP26, Sherd counting::CP27, Sherd counting::CP28, Sherd counting::CP29, Sherd counting::Imp26, Sherd counting::Imp27, Sherd counting::Imp28, Sherd counting::Imp29, Sherd counting::JG26, Sherd counting::JG27, Sherd counting::JG28, Sherd counting::JG29, Sherd counting::JGL26, Sherd counting::JGL27, Sherd counting::JGL28, Sherd counting::JGL29, Sherd counting::JR26, Sherd counting::JR27, Sherd counting::JR28, Sherd counting::JR29, Sherd counting::KR26, Sherd counting::KR27, Sherd counting::KR28, Sherd counting::KR29, Sherd counting::Misc26, Sherd counting::Misc27, Sherd counting::Misc28, Sherd counting::Misc29, Sherd counting::Unid26, Sherd counting::Unid27, Sherd counting::Unid28, Sherd counting::Unid29, Sherd counting::Unidentified6, Sherd counting::LP28, Sherd counting::LP29, Sherd counting::LP26, Sherd counting::LP27, Sherd counting::Basket number7, Sherd counting::BL30, Sherd counting::BL31, Sherd counting::BL32, Sherd counting::BL5, Sherd counting::CP30, Sherd counting::CP31, Sherd counting::CP32, Sherd counting::CP10, Sherd counting::Imp30, Sherd counting::Imp31, Sherd counting::Imp32, Sherd counting::Imp10, Sherd counting::JG30, Sherd counting::JG13, Sherd counting::JG32, Sherd counting::JG10, Sherd counting::JGL30, Sherd counting::JGL31, Sherd counting::JGL32, Sherd counting::JGL10, Sherd counting::JR30, Sherd counting::JR31, Sherd counting::JR32, Sherd counting::JR10, Sherd counting::KR30, Sherd counting::KR31, Sherd counting::KR32, Sherd counting::KR5, Sherd counting::Misc30, Sherd counting::Misc31, Sherd counting::Misc32, Sherd counting::Misc10, Sherd counting::Unid30, Sherd counting::Unid31, Sherd counting::Unid32, Sherd counting::Unid10, Sherd counting::Unidentified7, Sherd counting::LP32, Sherd counting::LP10, Sherd counting::LP30, Sherd counting::LP31, Sherd counting::Basket number8, Sherd counting::BL33, Sherd counting::BL34, Sherd counting::BL35, Sherd counting::BL36, Sherd counting::CP33, Sherd counting::CP34, Sherd counting::CP35, Sherd counting::CP36, Sherd counting::Imp33, Sherd counting::Imp34, Sherd counting::Imp35, Sherd counting::Imp36, Sherd counting::JG33, Sherd counting::JG34, Sherd counting::JG35, Sherd counting::JG36, Sherd counting::JGL33, Sherd counting::JGL34, Sherd counting::JGL35, Sherd counting::JGL36, Sherd counting::JR33, Sherd counting::JR34, Sherd counting::JR35, Sherd counting::JR36, Sherd counting::KR33, Sherd counting::KR34, Sherd counting::KR35, Sherd counting::KR36, Sherd counting::Misc33, Sherd counting::Misc34, Sherd counting::Misc35, Sherd counting::Misc36, Sherd counting::Unid33, Sherd counting::Unid34, Sherd counting::Unid35, Sherd counting::Unid36, Sherd counting::Unidentified8, Sherd counting::LP35, Sherd counting::LP36, Sherd counting::LP33, Sherd counting::LP34, Sherd counting::Comments, Sherd counting::Comments2, Sherd counting::Comments3, Sherd counting::Comments4, Sherd counting::Comments5, Sherd counting::Comments6, Sherd counting::Comments7, Sherd counting::Comments8, Sherd counting::Area[d1]{VL:Area List}, Sherd counting::PeriodIBLtotal, Sherd counting::PeriodIIBLtotal, Sherd counting::PeriodIIIBLtotal, Sherd counting::PeriodIVBLtotal, Sherd counting::PeriodIIKRtotal, Sherd counting::PeriodIKRtotal, Sherd counting::PeriodIIIKRtotal, Sherd counting::PeriodIVKRtotal, Sherd counting::PeriodICPtotal, Sherd counting::PeriodIICPtotal, Sherd counting::PeriodIIICPtotal, Sherd counting::PeriodIVCPtotal, Sherd counting::PeriodIJRtotal, Sherd counting::PeriodIIJRtotal, Sherd counting::PeriodIIIJRtotal, Sherd counting::PeriodIVJRtotal, Sherd counting::PeriodIJGtotal, Sherd counting::PeriodIIJGtotal, Sherd counting::PeriodIIIJGtotal, Sherd counting::PeriodIVJGtotal, Sherd counting::PeriodIJGLtotal, Sherd counting::PeriodIIJGLtotal, Sherd counting::PeriodIIIJGLtotal, Sherd counting::PeriodIVJGLtotal, Sherd counting::PeriodILPtotal, Sherd counting::PeriodIILPtotal, Sherd counting::PeriodIIILPtotal, Sherd counting::PeriodIVLPtotal, Sherd counting::PeriodIIMPtotal, Sherd counting::PeriodIIIMPtotal, Sherd counting::PeriodIIIIMPtotal, Sherd counting::PeriodIVIMPtotal, Sherd counting::PeriodItotal, Sherd counting::PeriodIItotal, Sherd counting::PeriodIIItotal, Sherd counting::PeriodIVtotal, Sherd counting::Phase

## Locus Index Layout  (TO: Locus, width 1300)
- objects: {'Rect': 1, 'Field': 9, 'Text': 6, 'GroupButton': 2, 'Graphic': 2, 'Button': 1}
- buttons: ?→Print Setup; ?→Go to Layout; ?→Go to Related Record
- fields: Locus::Description, Locus::LOCUS COMPLETE, Locus::Relevant for Report 1, Locus::Phase, Locus::Process of excavation, Locus::Final Locus, Locus::AREA1[d1]{VL:Area List}, Locus::Context report, Locus::Objects report

## PRINT Object Card Copy  (TO: Object, width 580)
- objects: {'Rect': 25, 'Text': 21, 'Field': 23, 'Line': 4, 'Graphic': 1}
- fields: Object::Object number, Object::Object[d1]{VL:Object}, Locus::Season, Locus::Locus number, Object::Basket Number, Object::Serial Number, Object::Level, Object::Type, Object::Period[d1]{VL:Period list}, Object::Stratum, Object::Diameter, Object::Width, Object::Length, Object::Weight, Object::Measure, Object::Measures Weight, Object::Material, Object::Material desc., Object::Joining Bascket, Object::Contact number, Object::Object description

## test  (TO: Wall, width 612)
- objects: {'Rect': 1, 'Field': 2, 'Text': 2}
- fields: Wall::Area, Wall::Picture

# Scripts

## Draft
    Enter Browse Mode
    Go to Layout [ “Picture Album” (Picture Album) ]
    Show All Records
    Insert Picture [ “image:../../../../Pictures/Stickers” ] ⏎ [ Reference ]

## BabyBasket Final Copy2
    If [ IsEmpty ( Daily Baskets List::Related Pottery Basket ) ]
    Copy [ Daily Baskets List::Basket Number ] ⏎ [ Select ]
    New Record/Request
    Paste [ Daily Baskets List::Related Pottery Basket ] ⏎ [ Select ]
    End If
    Go to Field [ Daily Baskets List::Locus number ]
    Commit Records/Requests ⏎ [ No dialog ]
    Go to Related Record [ From table: “Daily Baskets List 4”; Using layout: <Current Layout> ]
    Set Field [ Daily Baskets List::from level; Lookup ( Daily Baskets List 3::from level ) ]
    Set Field [ Daily Baskets List::Level; Lookup ( Daily Baskets List 3::Level ) ]
    Set Field [ Daily Baskets List::SQUARE; Lookup ( Daily Baskets List 3::SQUARE ) ]
    Set Field [ Daily Baskets List::AREA1; Lookup ( Daily Baskets List 3::AREA1 ) ]
    Set Field [ Daily Baskets List::SEASON; Lookup ( Daily Baskets List 3::SEASON ) ]

## BabyBasket Final Copy3
    If [ IsEmpty ( Daily Baskets List::Related Pottery Basket ) ]
    Copy [ Daily Baskets List::Basket Number ] ⏎ [ Select ]
    New Record/Request
    Paste [ Daily Baskets List::Related Pottery Basket ] ⏎ [ Select ]
    End If
    Go to Field [ Daily Baskets List::Locus number ]
    Commit Records/Requests ⏎ [ No dialog ]
    Go to Related Record [ From table: “Daily Baskets List 4”; Using layout: <Current Layout> ]
    Set Field [ Daily Baskets List::Locus number; Lookup ( Daily Baskets List 3::Locus number ) ]
    Set Field [ Daily Baskets List::AREA1; Lookup ( Daily Baskets List 3::AREA1 ) ]
    Set Field [ Daily Baskets List::SQUARE; Lookup ( Daily Baskets List 3::SQUARE ) ]
    Set Field [ Daily Baskets List::SEASON; Lookup ( Daily Baskets List 3::SEASON ) ]
    Set Field [ Daily Baskets List::from level; Lookup ( Daily Baskets List 3::from level ) ]
    Set Field [ Daily Baskets List::Level; Lookup ( Daily Baskets List 3::Level ) ]

## NewObject
    Copy [ Daily Baskets List::Basket Number ] ⏎ [ Select ]
    Go to Layout [ “Desktop Object” (Object) ]
    New Record/Request
    Paste [ Object::Basket Number ] ⏎ [ Select ]

## NewBasketFromLocus
    Copy [ Locus::LOCUS COMPLETE ] ⏎ [ Select ]
    Go to Layout [ “Desktop Basket” (Daily Baskets List) ]
    New Record/Request
    Paste [ Daily Baskets List::Locus number ] ⏎ [ Select ]

## NewBasketFromLocus for IPAd
    Copy [ Locus::LOCUS COMPLETE ] ⏎ [ Select ]
    Go to Layout [ “iPad List of Baskets” (Daily Baskets List) ]
    New Record/Request
    Paste [ Daily Baskets List::Locus number ] ⏎ [ Select ]

## Levels2
    Go to Related Record [ From table: “Daily Baskets List 4”; Using layout: <Current Layout> ]
    Set Field [ Daily Baskets List::from level; Lookup ( Daily Baskets List 3::from level ) ]
    Commit Records/Requests ⏎ [ No dialog ]
    Set Field [ Daily Baskets List::Level; Lookup ( Daily Baskets List 3::Level ) ]

## E3_NewObject
    Copy [ Daily Baskets List::Basket Number ] ⏎ [ Select ]
    Go to Layout [ “Desktop Object” (Object) ]
    New Record/Request
    Paste [ Object::Basket Number ] ⏎ [ Select ]

## E3_NewBasketFromLocus
    Copy [ Locus::LOCUS COMPLETE ] ⏎ [ Select ]
    Go to Layout [ “Desktop Basket” (Daily Baskets List) ]
    New Record/Request
    Paste [ Daily Baskets List::Locus number ] ⏎ [ Select ]

## E3_New SubBasket for IPad
    If [ IsEmpty ( Daily Baskets List::Related Pottery Basket ) ]
    Copy [ Daily Baskets List::Basket Number ] ⏎ [ Select ]
    Go to Layout [ “iPad List of Baskets” (Daily Baskets List) ]
    New Record/Request
    Paste [ Daily Baskets List::Related Pottery Basket ] ⏎ [ Select ]
    Commit Records/Requests ⏎ [ No dialog ]
    Go to Related Record [ From table: “Daily Baskets List 4”; Using layout: <Current Layout> ]
    Set Field [ Daily Baskets List::SQUARE; Lookup ( Daily Baskets List 3::SQUARE ) ]
    Set Field [ Daily Baskets List::from level; Lookup ( Daily Baskets List 3::from level ) ]
    Set Field [ Daily Baskets List::Level; Lookup ( Daily Baskets List 3::Level ) ]
    Set Field [ Daily Baskets List::Locus number; Lookup ( Daily Baskets List 3::Locus number ) ]
    End If

## E3_New SubBasket for IPad Copy
    If [ IsEmpty ( Daily Baskets List::Related Pottery Basket ) ]
    Copy [ Daily Baskets List::Basket Number ] ⏎ [ Select ]
    Go to Layout [ “iPad Basket” (Daily Baskets List) ]
    New Record/Request
    Paste [ Daily Baskets List::Related Pottery Basket ] ⏎ [ Select ]
    Commit Records/Requests ⏎ [ No dialog ]
    Go to Related Record [ From table: “Daily Baskets List 4”; Using layout: <Current Layout> ]
    Set Field [ Daily Baskets List::SQUARE; Lookup ( Daily Baskets List 3::SQUARE ) ]
    Set Field [ Daily Baskets List::from level; Lookup ( Daily Baskets List 3::from level ) ]
    Set Field [ Daily Baskets List::Level; Lookup ( Daily Baskets List 3::Level ) ]
    Set Field [ Daily Baskets List::Locus number; Lookup ( Daily Baskets List 3::Locus number ) ]
    End If

## E3_Levels2
    If [  not IsEmpty ( Daily Baskets List::Related Pottery Basket ) ]
    Go to Related Record [ From table: “Daily Baskets List 4”; Using layout: <Current Layout> ]
    Set Field [ Daily Baskets List::from level; Lookup ( Daily Baskets List 3::from level ) ]
    Commit Records/Requests ⏎ [ No dialog ]
    Set Field [ Daily Baskets List::Level; Lookup ( Daily Baskets List 3::Level ) ]
    End If

## E3_Levels2 Copy
    If [  not IsEmpty ( Daily Baskets List::Related Pottery Basket ) ]
    Go to Related Record [ From table: “Daily Baskets List 4”; Using layout: <Current Layout> ]
    Set Field [ Daily Baskets List::from level; Lookup ( Daily Baskets List 3::from level ) ]
    Set Field [ Daily Baskets List::Level; Lookup ( Daily Baskets List 3::Level ) ]
    End If
    Show Custom Dialog [ Title: "You pressed on FIX LVL button"; Message: "It will copy elevations from PARENT basket to the chosen SUB basket. ⏎ ¶Did you change elevations in PARENT basket and want to g…

# Privilege sets

- [Full Access]: records=CreateEditDelete, export=True, print=True // access to everything
- [Data Entry Only]: records=CreateEditDelete, export=True, print=True // write access to all records, no design access
- [Read-Only Access]: records=ViewOnly, export=True, print=True // read access to all records, no design access, write access to all global fields

Accounts per privilege set: {'[Read-Only Access]': 1, '[Full Access]': 7}