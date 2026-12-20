'use strict';
(() => {
 const K=2, VIEWS=['S','SE','E','NE','N'];
 const previousSprite=creatureSprite, previousAt=drawCreatureAt;
 const cache=new Map(), parts=new Map(), facing=new WeakMap();
 const cargoCache=new Map();
 const cargoWidth=8, maxCargoEntries=64, maxSpriteEntries=256;
 const [w,h,ax,ay]=CR_SIZE.wolf;
 const api=window.FantasyPublishedWolf={errors:[]};
 const canonical=v=>({SW:['SE',true],W:['E',true],NW:['NE',true]})[v]||[VIEWS.includes(v)?v:'E',false];
 // Baked from assets/fantasy/wolf-atlas.png (SHA-256 1602d75f6ea7a9e2be5759ae907f87ad4e704d5a9dcf964ebfa74818981e781b).
 // Preserve each detail profile's original registration, coat, eyes and paw joints.
 // A wolf can enter the scene before image loading or the deferred sprite queue.
 const bank=PX_FINE===1?
  {
   palette:[[0,0,0,0],[155,124,93,255],[183,151,114,255],[72,61,59,255],[145,132,120,255],[208,178,139,255],[118,106,99,255],[94,83,79,255],[126,96,69,255],[175,160,142,255],[52,43,43,255],[32,27,28,255],[228,202,163,255],[244,225,190,255],[41,33,23,255],[234,217,190,255],[52,40,32,255]],
   S:{"x":11.128465804066543,"y":0.7282809611829961,"dw":9.743068391866913,"dh":21.271719038817004,"cut":14.98033271719039,"limbs":[{"source":0,"x":14.051386321626618,"far":true,"phase":0},{"source":1,"x":17.948613678373384,"far":true,"phase":3.141592653589793},{"source":0,"x":14.051386321626618,"far":false,"phase":4.71238898038469},{"source":1,"x":17.948613678373384,"far":false,"phase":1.5707963267948966}],"pixels":"///////////////////WAQIDAgQFBgMHtggCBwUJAgEHCrYLAQYCAgIBBgq3BwgKDAUCAwO4BgcMDAUDA7gHBwIMDAsHuAcGAQ0NCwe4AQYDDQ0LB7gCAQUMDAEDuAIBCwwMBrgLAQELDQ0HuAICBgUNDQG3AgICAwwCBQG3CwsHDA0NBgW6CwELCwf//6D//////////////////98HAwcCAgIHAgG2CwcCAgIFBgILtgoBBQUCAgEBtwMGDAUMCwgHtwMHDAwFBwe4BwsNDAIHB7gHCw0NBgcBuAcLDQ0DBwa4CgINDAIBAbkIBQILAQK5Bw0NCwECuQINDQUHAQi4AgwMBQcCAgG3BQUNDQUHBwq3BgMKAQv//5n//////////////9YHAQYNBQEHDA0NDAYBAg0EBwOtBwoHBQ0NCAcFDAcBDQ0MBgsGrAMGCgYGDAwCAgcGAgINDAYHAwgKrAYDAQYGBQECAgICCAUIBgEHAa0CBwsGBgYHBgECAQcBBwYDBgKtBQEKAgYIBwcHBwYHCAYBCwEFrQECAwIEBQYDBwcDBwICAgcCAa0IAgcFCQIBBwoLBwICAgUGAgv//////////9b/mgsLhQsLtQEGCoMKAQa0CwgCDAMHAwMMBQELswcFBgYHBwMGAQYCB7MDBQcGBgcDBgcHAgOzAwQHBgYHBwYGBwQDsgcCBgcGDQcHDQYHBAIHsQECAwoLAQcHAQsDCgEGsAYCBAEGDgsBAQoNDgIHAgevCwUCBQwEAQICAgUMDAUFC68DAggNAgwNAgINDAINAQUDrwMDAgUCAQ0DAw8DAgYBAwOuBwMDAQoCBwUDCwUHAgoKAwcHrQcGBwcDDAEHAQYDAQUKBgcGB60GBwEGBAwFCAcQAQUBBAYGBgetBwUCBwcDAQIBAQUBAwYHBQUGrAsKBwUJAQYBDAwNDQEHAQIFAwOtBwoKDQIEBgUNDQwBAQUMAwMDC6wBCgMFBQUBAQUMAQIMBQUDCgGtCgMGBwMNBQUCAgUNDQMHAQcHrQsDBAUBBwgNDQ0NBwEIBQIHC////////////////9Y="},
   SE:{"x":8.023105360443623,"y":0.7282809611829961,"dw":15.953789279112753,"dh":21.271719038817004,"cut":14.98033271719039,"limbs":[{"source":0,"x":10.333333333333334,"far":false,"phase":0},{"source":1,"x":15.588888888888889,"far":true,"phase":1.5707963267948966},{"source":2,"x":19.75,"far":false,"phase":3.141592653589793},{"source":0,"x":10.333333333333334,"far":true,"phase":4.71238898038469}],"pixels":"///////////////////QBgcEBggHAgIMtgcGBAEBCgUMDbYCBAUCAQoFDAK1AwYCDAIBAwICAbYFDQUBBgoBAQa2AgwCBgcCAQa2CAgMAgEDDAEHtgcBAQIGCgUBC7cBBwEHCwwCuAoHAQsLDQK6B4ALDQW6C4ACBQwLuwUMDAG7BQoLAgu7CwsL//+m///////////////////ZDAEKCgMCAgUEtgIGAwMDAgIFArYBCgMHBwcCBQK2BwMHBgYKDAUCtwcHBgeABQwMtwcHB4EFDA22BgEGC4EBDAy2AwYGgggNDbcGAYIFDA23BgELgQIMArcGAQGBCwwMtwcBBwKACg0NtwcBAgEHCgIMuAoKCgsBDQy8CwEH//+c///////////////////iAQsHCgcIBgu3DAoDBwgBBrgMgAMBCAIBuAWACwEBDAO4CoEBAgwLuAuBAQUMuQuBAQ0MuQuBAQwNuQWBBQ0MuQqBAgwFuQGBAQ0MuQyBAQwNB7gNAYAHAgwNAQu2CwKAAwIMCg0CtgoGC4ALAwsKC///k///////////////1AMFBgYDAQUEBAcCBwYCDQkCCAgFDQwFAqULCgoFAgYDCg0CAQcBAQYEBQ0MDAEHDAcBAaULAwoMAQYHAwwMBQEKAQQGDAwNBQIBBwEHC6UHAwoBAQYGBgEFBQEDBQYGAg0CBwEBAQEHpQsHAwMCAgYGBQMBAgYFAggGBwEIBwEIBwemBgYHBwUFBAIMBgsGBwUBAgYBBwcHBgMHC6UGBwQGCAcCAgwMAQoKAwICBQQBCwcKBwgGC6UHBgQBAQoFDA0CBgMDAwICBQIMCgMHCAEG///////////V/6QLBguDAwq2AwcFggMFAbUKDAsMAwMDAwwItQMNCwwKBgMGBwK0BwcMBwMGBgYDBgqyBwQHAwcHBgcGBgcHBgqxAwkKCgQBBwYHDAMDDAOwCgMGAwwCBwMDCwsBAwsKrwsDBwYFBQYKBw4MAgUBAwcDrwcGAwUFBgwFBQQMDAIBAa8HCgYHDAIBDQUMDA0NDQIBA64LAgYHBgoNDAwFDAwNDQsLC60DBwMEBwMHDAoMAQgCAwwBA6sDAwMHAwQFBgYBAwMMDAEHAwcGCqkLBwMDCgYDBgcCBgQBBAYCAggIAQcQqAMGBwMDCgcGCgYFAQMKCQEFDQICAQMKqAYDCgMDCgQGAwoMAgIHAwMFBQ0MDAYCpwYGBwoEBwoDBgcHAgEFAgQBBgUNDAYCpwsEBgcHBAcDCwYHAQcKBQUFAQUCBQYCDKcKBgYHAgYGBwoHBwQGBgcHDQIFDAECBQGmCwIHBgcMAgQGBwYHAQIMBAYCBw0MDAwD////////////////0g=="},
   E:{"x":3.0693160813308697,"y":1,"dw":26.86136783733826,"dh":21,"cut":15.07,"limbs":[{"source":0,"x":4.804347826086956,"far":false,"phase":0},{"source":1,"x":9.76595744680851,"far":true,"phase":1.5707963267948966},{"source":2,"x":21.115384615384617,"far":false,"phase":3.141592653589793},{"source":2,"x":21.115384615384617,"far":true,"phase":4.71238898038469}],"pixels":"///////////////////GAwQEAgQCDAa3BAcCAgIBDQG3AwICBQUMDQK3AQEMDA0NAQG3DAwNDQwNAQG2CgUMDQUFBQEDtgECDAIMAQgBC7cFAgwCAgYIuAECBQgBCwq4BgEBAwe7BwYLvQv////1///////////////////OAQMHDAIFBQUMDAcHBwuxBgoKCAUFDA0NAgcGB7IDCwoFAgwMBQEKBwYLsgMKBQUFBQIICgcGCrMKAgwFDAIHBwcGC7QMDAINBQsHBwa2AQENBQMGBwYGtgECBQGABwcIA7YGDAwKgAsHAQG2CA0MggcBAbYBDAyCAwEBtgINDAuBCwEBAQu0AgIFDAKBBgECBwKzAQwCDQULgAcGAQsGC7IHAgoBCwv//6r//////////////////94HBwYIBwYDBwUFBQQGCwOwC4AICwYKBwcMAgUCAgcHtQuAAQ0CBQIFBwe3CwUFBQwKBgu4BQIFDAMBuQUMDAwGArkBDA0NAQW5AQwMDQEFuQwFDQwBBbkMBQICAQK5CwUNDAYCugwNDQoCBbkCDAENBQcMCAu2BgUMDAwCAQEKtgsIAgoBCv//kf//////////////yQMDBgcDCgUNAgUGBAQEBwYBAQYCAgUEAgEEBAYHAwUEBgYFDQIFAQgFlQsDAwcDBwoNDQwCBAQEBAYEBQECAQUEAgICBQYFAgcMAQYGAg0MDQUBApUDBwMDBwEBAgwNBQECBAQGAgwIBQwMAgUBDAUFBQEHDQEEBgQMDAECAwqUCwYHBwcHAgcMAg0BBQIEBgQMAQEHDAINDAwMAgICCAgMAQYGBgwBBgGWCgYGBgYGBQcFBQINAgUCBAIMCgMGBgcMAg0MBQUGDQ0BAQYGAQEHAwqWBgYGBAEBBQgLBQwNBQIECQwMAwMKBwEBBgUIDAgHAgwCBQIHCAcHlwMEBAIEAgwGAQMHDAIFBQUMDAcHBwuBBwcGCAcGAwcFBQUEBgsDmAQHAgICAQ0BBgoKCAUFDA0NAgcGB4ILgAgLBgoHBwwCBQICBwf//////////9H/sQq9AwcLCrgLCwsHAwgKtgsHBgcHDQMCBwuzCwcGBAYKCg0LBwYHC7ILBwQGAQMHAQMCBgYHsQcGBgMJBgMDAwIHBgcMBrAHBgcDBgIKDAUBAwcBCweuCwMHBwoGBgYFBQcDBwQMDgIBrAMHAwYJBwMEBwUNBg0BDAIMDAwBqQMDBwMJAgIGBwQHDQIGDQUFDA0NDQ0KB6cKBwMKCgIEBQYHBwMKDQUMBQUCDAwNC54KhQsHBwQEBgMDAwYFAQIEBAcCAQUGBwECAweaCwcHAwMHAwMHBwcDAwoKAwQJBwMDCgYCBQQCAQMIAQecCwcHBgYGBwMDAwMKBwYHBwMKBgICBwMHAwsDBQcFAgIBAgGbCgsHAwcGBwcDAwMDAwMDBwYHAwsECQMDBwcDAwIGBAYFAQUGmAoHBwsKBgkCBgcDAwMKAwcHCgoKBgoLAQIEAwYEBgMGAgEHBgcNDJgDAwoHBAYJCQQHBwMKCgMHBwcDAwMLCgoJBAcHBAQHAwIMAQIBAQWWCwcDCgoBBgQEBAQGBgMDBwcGBwcHBwcDAwYGBQMDBgQEBgMFAQIFDJYLCgcHCgIMBgYEAgkEBwcHBAYCBwcHBgcHBwMEAgcHBgQCBgYKAwwFBQuVAwcGBwoMBQUCBAIJBgcGAwYFBQYBBgcHBwcDCgQBBgcEAgUBBgEBBQv////////////////L"},
   NE:{"x":7.809611829944547,"y":0.9223659889094264,"dw":16.380776340110906,"dh":21.077634011090574,"cut":15.04438077634011,"limbs":[{"source":0,"x":9.9875,"far":true,"phase":0},{"source":1,"x":17.420289855072465,"far":true,"phase":3.141592653589793},{"source":0,"x":9.9875,"far":false,"phase":4.71238898038469},{"source":1,"x":17.420289855072465,"far":false,"phase":1.5707963267948966}],"pixels":"///////////////////QBwEGBwQCBgUFB7ULAgQCBAICDAwBtQICAgIEDAwFAQK0CwQCAgQBDQ0CBgK0BgIFAgwMDA0FAQe1DQUMDQ0FDAEHtQoFDQ0MDAEBAQq1AggCDQUCBQEHtgYCAgwFAgIHCrcBAgUCBwG5BwEBBgsDugoBAwcBuwoHBwELuggHCAECugcLAwYH//+n///////////////////aCggBDAICDAwLAwMHAQwFBK8DBwYBAQwMDAMKCwcBDAUBrwoLBgUMDQULBweABwEMBQqwCwUMBQUBBwcHgAsBDAWxAg0BAgYHCAcHgQEMBbALDQwMAYALCAaCAgwCsAIMAgWBCwEBggEMBbAIAQEBgQsCAYICDAywCwIMAYEBAQELgAoMBQWxAg0BgQMDAYILAgWxAgwFgQsBAQuBCAwMsQIMDIELBgEBgQYMDAsLrwEMDQcCCAcIAQOABgEMDQwLrggCDA0NCwoKA4ELCggCAQuuBwoIAgcL//+d///////////////TAwMEBAQDBwwFAgQCBgkGAQcEBgYCBQYHAqYKBwQHBgcDCg0NDAUCBAYCBgEEAgcFAQYBpQsHBwYDAwYBAQ0MDQIFBgcFCAECAQMFAQYLpQMHAwMHBwECAgINDAIFBAYMCAIBCAEFAQamBgcHBwYGAQ0BAQ0FDAUEBAwGAQgGDQEHC6UBBgcHBgYCAgUDAQIMDAIEBQIGBgMGDQUEpQcBBgcEAgYFBQcKCAEMAgIMDAsDAwcBDAUEpQsCBAIEAgIMDAEDBwYBAQwMDAMKCwcBDAUB///////////U/6YLC4MLuAcDggMKtwoHCgMHAwcKtwoGBAcEAwMKtgcEBAYGBgEDAwu1BgIGCQQEBAYKA7QGAwMDBAMEBAIHBwuyCwcEBgcHBwMEAgIGswYHCgoKBgYHAwYFBgKxAwYEBAQEBwMHBAYGAgewCwcGBwYCBAkGAwYDAgYKrwsKAwMKCwoDAgIGAwcBBwasCgoDBgQGBAcDCgMKAgICAQYCCqoDBwYDAwMKBwMEBgcDAwYDBQIFB6kLBwcHBgYGBgMDCgcGCQYDAwoBAwULqAcDCgMKBwMHAwcDAwMLCQQGAwcKAwIHpwcKBwMDAwcGBgYHAwMDCgYHAgMGBwcIAqYHCgoDAwoGBgkCBAcDCgMDAwoEBgcECgUKpQMLAwMDAwcFBAIJBAQHCgcHAwMEBgMGBwWlCwcDBwcDAwcMAQYEBAIHCgEHBwMKBwcGBgKmAwYGBgMHDA0CBQIECQYDBwQGBwYGBgcBB////////////////9E="},
   N:{"x":11.516635859519408,"y":0.7282809611829961,"dw":8.966728280961183,"dh":21.271719038817004,"cut":14.98033271719039,"limbs":[{"source":0,"x":14.206654343807763,"far":true,"phase":0},{"source":1,"x":17.793345656192237,"far":true,"phase":3.141592653589793},{"source":0,"x":14.206654343807763,"far":false,"phase":4.71238898038469},{"source":1,"x":17.793345656192237,"far":false,"phase":1.5707963267948966}],"pixels":"///////////////////XAgIMCAcEAQa3AQICCwcFBAa3CwUBBgwFAgG4AQwIDQICArgBDQsCDQUCuAoNCwsNAgW4BQ0CAQ0MDLgFCAYLAQwMuAIBCIAIAgW4DAIIgAEBArgNAgGBCwG4DAIIgge3DAIBAboCDAEIAboDAQcKB///o///////////////////3wcGAQcCBQUBtwcGAgUHAQEBtwYCBAwLBgIKtwQEAQwFAgG4AgYMAgwMAbgCBQwCDA0LuAENDAUHDQW4DA0CAgcGBbgNDQgHBwECuAwCAYAIAgW4AQYGgAECDLgBB4EIAgy4B4IIAQIFuwEIAQwCugcDBwgK//+W///////////////XAgYFDQECBgYGBgQKDA0HBq8CBgINCgYEBAQEAwYFDQYGA60LAgYFBQcDAwEEBgMHAgwEAa4LBQQFAgMGAwMGBwcHCwUCAa8BAgIBAQYHBwcHAwEGAQUHrwMMBQECBwEHBwcHBgsCDAevAgIMCAcEAQYHBgEHAgUFAa8BAgILBwUEBgcGAgUHAQEB///////////X/5sLA4QDCrYDBwqCCgcDtgMHAwcKAwMHA7ULAwsGBgcEBgoDtQsDBAcHBwYGBgoLtAMCBgYEBgQEBAYLswoGAgYEBwYKBAQBAbMKBQYGCgoLAwoBBgIDsgEIAwcDAwMDBwMKBAKxBwEKBgYGBgcGBgYHAwYKsAsLBAYDBwoHBwMGBAMHsQsKBwoDAwoKAwoKAwcHsQYBBwsDBwMDBwMKAwYGsAcGAwcGBAYGBwYGBgMLBgevCwcDBgYHBgcDBwcGBgcDCguuBwoHBgMHCgMDCgoHBgcLB68DAwcDAQcDAwoDCgcHBwcDrwMEAwQFAQcKAwMHBgIHBgoKrgoEBgUMCgMDAwMDBQwHBgavBgIHAQUHBwcDBwoKDQYEBK8GBAIFAQoEBgcHBgoBBQYE////////////////1w=="}
  }:
  {
   palette:[[0,0,0,0],[183,151,114,255],[155,124,93,255],[52,43,43,255],[118,106,99,255],[208,178,139,255],[94,83,79,255],[72,61,59,255],[126,96,69,255],[175,160,142,255],[228,202,163,255],[244,225,190,255],[32,27,28,255],[145,132,120,255],[41,33,23,255],[100,73,54,255],[52,40,32,255]],
   S:{"x":11.128465804066543,"y":0.394947627849664,"dw":9.743068391866913,"dh":21.271719038817004,"cut":14.646999383857057,"limbs":[{"source":0,"x":14.051386321626618,"far":true,"phase":0},{"source":1,"x":17.948613678373384,"far":true,"phase":3.141592653589793},{"source":0,"x":14.051386321626618,"far":false,"phase":4.71238898038469},{"source":1,"x":17.948613678373384,"far":false,"phase":1.5707963267948966}],"pixels":"//////////////////+WAQIDAQQFBgcEtggBBwIJBQgGB7YHAggFAQEBBAO3AggDCgEBBge3BwYGCgoFBwe4BgYBCgoDBrgGBAELCwwGuAYGBwsKDAa4AQgFCwsIBrgBAgQBAQG5AQIMCwoGuAIIAgQLCwK3AQEFAgUCAQK3DAwCCgsLBQq6DAUDAwL//+D//////////////////58EAwYFDQIMAQG2BwYCBQEBBAEDtgMCAQEBAQICDLYHAgUBCgwICLcHBgoKBQYGuAYMCwsBBga4BgwLCgIGArgGDAsLBwYEuAcCCwsBBgi5AQUBBAIBuQQLCgwBAbkBCwsHAggMuAIFAQUCAQEMtwsKCwsKAgIDtwIGBwUD///Z//////////////+WAwQNCgIEBwoLCwoGAgIKDQYHrQcGBAsLBQQICgoEAgULCgYGBqwMBAwEBAsLBQgGBgIKCwsGBgMErAcEBwIEAgsEBQICBQIKBAQCBwIMrAEGAwYGAggEAQECAgIGBgwEAq0BAgMCBgQGCAgGCAYEBAIHAgWtAQIDAQQFBgcEBAMGBQ0CDAEBrQgBBwIJBQgGBwcGAgUBAQQBA60HAggFAQEBBAMDAgEBAQECAgz//////////9baAwOFAwO1AQIDgwMCArQMAQYIAwYHDAQGAgyzAwUKBQMGBgMCBQoMswcKDAQGBgQGBAwKB7MHDAQEBAYHBAQEDAayDA0NBA0FBgYBAQYNDQyxDAEHBwUKBwYKAgcHCQywDAUNAwQOAwICBw8OAwQFsAwBAgUBAgIBAQIFDQIEAgyvBgEKBQoLCwEBCwsFBQUFBq8DBAQKCgoLBwcLBQUBAgQDrgwGBwEDCggKBwMLAgEHAgMHDK0EBAYHBwUIAwwMBwgFBwcHAgSsBwcHBg0ECwEEBxAGAQgEBAYGBwOsBAUCBw0HAgECAgEEAg0GBQEGrQcBBQEGBAEKBQUKAQYEAQUBB6wHBgMCBQENBgoLCwoCAgEKAQMDA6wEAwcKBQICCAoKBAEBCgUHBwKtBgcEAwQKBQEIAgEKCgYHBgcGrQwHAQIGBQEKCgsLAgoGBQIGDP////////////////+W"},
   SE:{"x":8.023105360443623,"y":0.394947627849664,"dw":15.953789279112753,"dh":21.271719038817004,"cut":14.646999383857057,"limbs":[{"source":0,"x":12.809242144177448,"far":true,"phase":0},{"source":1,"x":19.190757855822547,"far":true,"phase":3.141592653589793},{"source":0,"x":12.809242144177448,"far":false,"phase":4.71238898038469},{"source":1,"x":19.190757855822547,"far":false,"phase":1.5707963267948966}],"pixels":"//////////////////+QBwYEBAQCAQ0FCggDDAwKsAwEDQICAwUFCgUCAwcDArABBAICAgcFCgoCBwcGBwavBwQEBQEBBgUBAggHBwQGA68DAQoKAggDAQIIgAYGBAQMsAUKBQQGBQEEDIAGBgYMsAMCCwICAwECBIAGBgQGsQgBAQEGBwUCBoAGCAazAgQCBgMFAgyADAYCswYGAgwDCwGCBAIMswwGgAwLBYIEAgK0A4ACCwoMgQYCBAy1AQEBBIEGAgICAbQFBQsBDIAMBgQGDLQGDAcH///m//////////////////+fAQUNAgMGBgcGBgy0AQECBQMDBgQCBLUBBQEKgAcICAECtQUFAQWADAICBQG1CgoKBoAHAgIKA7UBCgsMgQIFCrYBCwsMgQIKC7YCCwoMgQIKCrYCCwsFgQELCrYFBQEIgAwFCgG2BwoKDIEGCwq2DAoKCoEBCgsDtQMLAQKBBgoBCgu0AgsLDAKABgULBwsBswYFCAcBDIAEAQMCA///0///////////////lAcFDQQHBQUBBAYBBAQBCgEEBAQKCwoLCKYHDAUCBAcDCgEEBggEBAEKCwoFCAILBwYCpgYMCgEEBgMLBQECBAINDQoFCwoCCAYIAgelBgYDAQ0EBgYBCgUCBwENBAULBQIBAgICBqUHBgcDAgUEBAEHAgEEBwUEBAYBAgYCAgQGDKUGBgYHBQENDQoEBgIEBQEBBgYIBwQIBwYDpQcGBAQEAgENBQoIAwwMCgEFDQIDBgYHBgYMpQwEDQICAwUFCgUCAwcDAgEBAgUDAwYEAgSmAQQCAgIHBQoKAgcHBgcGAQUBCoAHCAgBAv//////////1eUMhAwMtgMGDIIDDAS1DAUMBQcMAwYKAbUHCwMFDAQHBAEBtAcHCgYCBwYGBwYGswQMBgEDDQYEBgcGBLIMBAYHDQ0EBA0KBgYKBrEGBgcEAgYGBgIGCgcCA7AGBwQKBQ0HAw4MDAUGAgawBwQDBAUGBQECDQoBAQIEA64DBgYGCgEKCgUKCwsLCwECB60DAw0EBwUGCgsBCgoKCwsMBgytDAYEDQYHBwsBAQUFAwoLAQysDAMGAw0BBgQGBwcKBQQGBwIEDKoHBgcMBAYGAg0GDQQEBQUCBgYEBxCoDAYGBwcMBgcEBgUCBAYJAgIKAQIGB6kGBgcDBwMNBAMHBQICBgQHCgULCgUGAacGBAYDBgYDBg0GBwIBBQIEBgEFCwsFAQSmDAQNBgcEBgcHBAYEBwMLBQUBAQEKAgIFpwwEBAYCDQQGDAYGAQQGAQELBQUFAgEFAaYMCAYEBgoNDQYHBAcCAQoGBgoECgUBCgEM/////////////////5E="},
   E:{"x":3.235982747997534,"y":0.6666666666666679,"dw":26.86136783733826,"dh":21,"cut":14.736666666666668,"limbs":[{"source":0,"x":4.861111111111111,"far":false,"phase":0},{"source":1,"x":9.92156862745098,"far":true,"phase":1.5707963267948966},{"source":2,"x":21.433333333333334,"far":false,"phase":3.141592653589793},{"source":2,"x":21.433333333333334,"far":true,"phase":4.71238898038469}],"pixels":"//////////////////+HDQQNDQQFCLcHDQ0BDQEKBbcEBgEBAgoKBbcDBQEKBQoBAbcBCgsKBQsBArcKBQsLAgsCBrcEBQoKAgUCBrcGAQEFAgIIDLcCAgsCAgQEuAMHAQgIgAy5AwIDB7wI/////7X//////////////////44CBwQBCgUCAQoKCgcGBoAGrwgGAwECBQoKCgoDBgYDsQYGBwIKBQoKCgQGBASyCAcHCgIFBQEIBgQGswQHCgEFBQIHBgYGtAwLBQoKAgcGBga1BgoLCgUHBwgItgwFCgUMBwcGCLYMBQUBgQYCArYMCgoCgQYCArYMCgoGgQwCAgy1DAoKAoIEAgG1BAoFCAyBBgIBBwGzCAoLCwgCgAYIAgECA7IDAQMCBwP//+r//////////////////54MCAYCAQgGBQUBBQUNBAcMrwwMBgYDBgYGCwoFBQ0DBrIHgAeABwMLCgUFDQcGuAULBQoBBgK4BQoBCgICBrgECgUKAwIMuAcKCgoHAbkMCgsLAgG5AQoKCwcFDLgDCgoFBgEDuAIBCgoGAQO5AQoLDAEFuQIKBQEMAgoCA7YGBQsLCwECBQa3CAUBBgwHDAz//87//////////////4oGBwQGAwMLCgUNBAkEBAQBBAECAQ0FDQ0GBgYGBAIEBAQBBQoFCAICAZUHBwQHBgYFCwEFBQQNAQQECgYCBQEFAQUNAQECDQYBAQQGDQsKCgEBAgyVBAcHBwQGAQsLBQEFDQ0EBAsHCgEFAgUBBQUBBQUECgUNBAQFCwoIAQOVBAYHBwYCAwIKCwUBAQEEDQELBwIKCgEKBQoKCg0CBwoBDQQECgEGCAaVBwYGBgYEBQQBAgoKCgUBBAIKBQYHAQIKBQoLBQoFBwoKAgQEBAUCBAaWDA0EDQQNAQIEAgELBQUBDQULAwcDBgcBBAoBAQUCAwoCCgkEBAcHA5cNBA0NBAUIAgcEAQoFAgEKCgoHBgaABgwIBgIBCAYFBQEFBQ0EBwyXBw0NAQ0BCgUIBgMBAgUKCgoKAwYGA4EMDAYGAwYGBgsKBQUNAwaYBAYBAQIKCgUGBgcCCgUKCgoEBgQEhAeAB4AHAwsKBQUNBwb//////////9H/sQwDDAy6AwIFAwe3DAQHBgMLBwa0DAYNDQQHBQMFAwYMswwGAQIHAwIEBgYGBLIGBAcEAQYHBw0NBgQCBrAMBgQHBwEEBwEBBwYHAgoMrgcGBgYDDQ0BCgUEAwMBAQoCrQwDAw0EBAYEAwsFBAIKBA4BAgKqAwYHAwEBDQYNBAUKAQUFCgsLCwsLAQeoDAcHAwcBDQ0EBgUHAQsFCgoLCwsLCgykDAcEBAkEBAcEBgUBAgQGBgEBAQECBQIFBQiaDAwDBwMHBwMMDAwHAwMNDQ0EBwwDBQQFAgEEBwcKAgeBBgeYDAYGBAQGBgYHBwcHBAQGBwcMCQkNAwYGDQYFBAUBAQYKAZwMAwYGBgYGBwcHBwcHAwQEBgcGBgENBwcGBwcBBwIGBQQCCgSYAwYHBwMEBAQGBwcHBwcHBgcDAwYGBw0CBAcGDQQHBAQGBgQBBQqYDAYHAwQNCQkNDQYHAwMHBwYGBwcDAwMGDQEHBwQNBAcDBQ0CBgEKlwMGAwMHAg0BDQ0EBAYDAwYGBgYGBgcGBwwNBQIHBA0NBgcBDQECCgeWBgcHBgMLAQ0GDQECBgYHAg0EBAYGBgYHBwcDBQ0EBw0NDQIHBgoLBQGWBgYEBwoKDQ0NAQkNBAYGBg0BAQ0EBAYGBgYHAQQEBgQBDQECBgQLBgH/////////////////ig=="},
   NE:{"x":7.809611829944547,"y":0.5890326555760943,"dw":16.380776340110906,"dh":21.077634011090574,"cut":14.711047443006779,"limbs":[{"source":0,"x":10.013513513513514,"far":true,"phase":0},{"source":1,"x":17.408450704225352,"far":true,"phase":3.141592653589793},{"source":0,"x":10.013513513513514,"far":false,"phase":4.71238898038469},{"source":1,"x":17.408450704225352,"far":false,"phase":1.5707963267948966}],"pixels":"//////////////////+QAwEEBA0BBAEFCLUGAgQCDQECCgUGtQ0BAQEBAQUKAgG0DAECAQENCwoCBAG0AgEFBQoKCgsBBAK1CgEKCgsFCgIEtQwKCwsLCgIFAga1AQIFCwUFBQEGtgIBAQoBAQEIB7cCAQUFBAIDuAQCAQIMB7kMBwIMAwS7BgYGArsCBgQCAbkMBgMGAgL//+f//////////////////5oMAggKAQ0BCgwGBgYKBQUJrwMGAgECCgoKAwMDBgUKBQKvBwYEAQUKBQQHB4AGAgoFArAMAQoFCgIGBgaABgIKAbECCgEFAgYEBgaBAgoFsQsLBQGABggEA4ECCwWwBQsBCgyADAICggEKBbAIAQEFgQwCAoIBCgWwBAIFAoEIAQIMgQoLBbADAQoEgQYGAoEMAwEBsQELBYEMCAKCBgUKsQEKCoEMAgIDgQgKC7ECCwoMgAQGBgIGgAYCCgsLrwgFCgsGAwYGBAOAAwQBCgEDrgQGAQUBA///3f//////////////kwMEDQ0NBwYLAQoBAQQBBAQGDQQEAgEBBgGmDAQNBAQGBgwKCwoFAg0EAQYIDQ0CBQIEAaYGBwQHBwYEAgsKCwUFDQQFCAIBAgMLAQQDpQQGBgcGBgQIBQoLCwEFBAQFCAEBAgQKAgSmBgYHBgQGBAoBCAsBCgUNBAoIAQIDBQEGA6UGBAQGBAQBAgoHAQUKCgENBQEGBgcBCgEEpQMBBAQNAQQBBQgMAggKAQ0BCgwGBgYKBQUJpQYCBAINAQIKBQYDBgIBAgoKCgMDAwYFCgUCpQ0BAQEBAQUKAgEHBgQBBQoFBAcHgAYCCgUC///////////U7Ay4BweCAwO3DAYHBwMHBge3BwwEBAQHBge2DAYNBgQNBAMHBrQMBw0BDQ0EBAQDA7QGDQ0DDQQJDQ0GAwyyBwMNBgYGBwYJDQIGswcEBwYHBAQGBgQFBwGxDAwEDQYEAwYEBAcCAQKwDAcEDQQBDQ0EAwQEAgIMsAMMAwMNAwYBAQ0HBwIGAq4HBA0EBgYDBwcNAQENBAQBA6sDAwcHAwYEBA0EBgcDAgQKAQUEqQcGBAYEBAYGBwcDDQQNBgcHAwEGBQOoBwYDBwYGBgYGBgcHAwMJDQYHBwMHAQynAwMHBwcHBwYEBAYHBwcDBAQNAwQGBgQCpgYMAwYHBwcEDQENBgcHBwYDBw0GBA0GAQSlDAQHBgMDBwIEDQEBDQcDBgYHAw0NBw0HCqYBAwcHBwMMCwECDQ0NBgcIBAYHBgYGBAQBpQwHBAYEBwcKCw0BAgEBBAcGDQQGBgYEBAEG/////////////////5E="},
   N:{"x":11.516635859519408,"y":0.394947627849664,"dw":8.966728280961183,"dh":21.271719038817004,"cut":14.646999383857057,"limbs":[{"source":0,"x":14.206654343807763,"far":true,"phase":0},{"source":1,"x":17.793345656192237,"far":true,"phase":3.141592653589793},{"source":0,"x":14.206654343807763,"far":false,"phase":4.71238898038469},{"source":1,"x":17.793345656192237,"far":false,"phase":1.5707963267948966}],"pixels":"//////////////////+XAgEKAgQEAgS3AQEFDAwFDQS3BAUCBAUFAgS4BQUECwEBAbgCCwwFBQ0BuAwLDAwLBQG4AwsCAgoFCrgKAQIDAQsKuAECAgwIAQW4CgEEgAICAbgKAQiAAwMCuAoBCIIItwMBAgiCA7YHCwIEAroGAQgGBP//4///////////////////nwYGBAYBBQUCtwYEAQECAgECtwYNAQoHAgEDtw0NDQoDAQG4AQ0FBQUKArgBAQsCCgoMuAEKCwUICwO4CgoKAQMBCrgLCgQCBgQCuAoBAoAGAgW4AQIEgAQBBbgCDIEIBQq4BIIEAgUMuwIEAgsGugQGBgUG///W//////////////+XAgIFCwEEBA0GBA0MAQoGBK8CBA0LAw0EDQ0NBgQKCwYIA60MAQQBCgQDBgINAgcEAQsEBAOtDAEEBQEHBAcHDQYGBwwKAQKvAQECAQMEBgYEBwYCCAEFBK8CAQUCAQQEBgYGBgQMAgoGrwIBCgIEBAIEBgYEBgEFBQKvAQEFDAwFDQQGBAEBAgIBAq8EBQIEBQUCBAYNAQoHAgED///////////X2wwDhAwMtgcGA4IMBgO2BwYHDAwMBgYGtgcHBAQGBAQHB7UMAwQNBAYEDQYDA7QGAgQEDQQNBgQGB7QNAQ0NDQ0GAQIBBLMEAQEDBgMHAwYCAQQEsgEJBwcGBgcHBwcGAQKxAgIHBwQEBgcGBgQHBAYMsAwHBw0GBAYGBAYEBAcEsQMGBgMDBwcDAwMMBAQDsQcCBgcDDAcDBwwHBwQGsAwEBgMGBAYGBgYEBAMHDQavBgYMBg0EBAQGBAYNBAwHBq8HDAYNBgYDAwcHBwYEBAwGrwYHBgYEBgcGBwYDBgcEBgavDA0GBAUCBAMDBwcEAgcEDAOuDA0EAQUHBwMHAwYBBQYEBq8HAQQECgQDBgcGBwMLBg0ErwYCDQECDA0GBwYGAwoNBA3/////////////////lw=="}
  };
 function baseParts(view){
  if(parts.has(view))return parts.get(view);
  const {pixels,...pose}=bank[view], bytes=atob(pixels);
  const layers=[];
  // Palette indices < 128 are single pixels. A high bit skips 1..128
  // transparent pixels. Each layer occupies one full 2x frame.
  for(let i=0;i<bytes.length;){
   const cv=mkCanvas(w*K,h*K),ctx=cv.getContext('2d');
   const image=ctx.createImageData(cv.width,cv.height);
   let pos=0;
   while(pos<image.data.length){
    const code=bytes.charCodeAt(i++);
    if(code>=128)pos+=(code-127)*4;
    else{image.data.set(bank.palette[code],pos);pos+=4;}
   }
   ctx.putImageData(image,0,0);
   layers.push(cv);
  }
  const head=layers.pop(),body=layers.pop();
  const p={w,h,ax,...pose,legs:layers,body,head};
  parts.set(view,p);
  return p;
 }

 function paint(c,p,view,f){
  if(f!=null&&(view==='S'||view==='N')){
   const pose=weightPose(p,f);
   function leg(track){
    c.save();
    c.translate(track.x+track.offset,p.cut+pose.hip);
    c.scale(1,track.stretch);
    c.drawImage(p.legs[track.source],-track.x,-p.cut,p.w,p.h);
    c.restore();
   }
   for(const track of pose.limbs)if(track.far)leg(track);
   c.drawImage(p.body,pose.lean,pose.hip,p.w,p.h);
   c.drawImage(p.head,pose.lean,pose.hip,p.w,p.h);
   for(const track of pose.limbs)if(!track.far)leg(track);
   return;
  }
  const idle=f==null,t=idle?0:f/12*Math.PI*2,bob=idle?0:Math.round(Math.sin(t*2)*.8)/K;
  const leg=L=>{const front=view==='S'||view==='N',phase=t+L.phase,sw=idle?0:Math.sin(phase)*(front?.035:.15),lift=idle?0:Math.max(0,Math.cos(phase))*.75;c.save();c.translate(L.x,p.cut-lift);c.rotate(sw);c.drawImage(p.legs[L.source],-L.x,-p.cut,p.w,p.h);c.restore();};
  for(const L of p.limbs.filter(q=>q.far))leg(L);c.drawImage(p.body,0,bob,p.w,p.h);c.drawImage(p.head,0,bob,p.w,p.h);for(const L of p.limbs.filter(q=>!q.far))leg(L);
 }

 // Quantize the weight shift and the landing plane on the common half-pixel
 // grid. A swing compresses the leg below its joint instead of sliding the
 // complete cutout upwards, so the shoulder and hip keep their overlap.
 function weightPose(p,f){
  const angle=f/12*Math.PI*2;
  const roundHalf=x=>Math.round(x*2)/2;
  const hip=roundHalf(Math.sin(angle*2)*.4);
  const lean=roundHalf(Math.cos(angle)*.5);
  const floor=p.y+p.dh;
  const length=floor-p.cut;
  const limbs=p.limbs.map(L=>{
   const side=L.x<p.ax?-1:1;
   const swing=Math.cos(angle)*-side*(L.far?-1:1);
   const lift=roundHalf(Math.max(0,swing)*(L.far?1:1.5));
   const depth=L.far?1:0;
   const offset=L.far?-side*.5:0;
   return {...L,lift,depth,offset,contact:floor-lift-depth,
    stretch:(length-lift-depth-hip)/length};
  });
  return {hip,lean,limbs};
 }

 function heading(u,face=1,view='E'){
  if(!u)return view==='E'&&face<0?'W':view;const old=facing.get(u);let dx=0,dy=0;
  if(u.path?.[u.pi||0]){const p=u.path[u.pi||0];dx=p[0]+.5-u.x;dy=p[1]+.5-u.y;}
  else if(u.action?.path?.[u.action.i||0]){const p=u.action.path[u.action.i||0];dx=p[0]+.5-u.x;dy=p[1]+.5-u.y;}
  else if(u.tx!=null&&u.ty!=null&&(u.tx||u.ty)){dx=u.tx-u.x;dy=u.ty-u.y;}
  if(Math.hypot(dx,dy)<.01&&old&&u.moving){dx=u.x-old.x;dy=u.y-old.y;}
  let dir=old?.dir||(view==='E'&&face<0?'W':view);
  if(Math.hypot(dx,dy)>.001){
   dir=['E','SE','S','SW','W','NW','N','NE'][(Math.round(Math.atan2(dy,dx)/Math.PI*4)+8)%8];
  }else if(old&&u.tx!=null&&u.ty!=null&&face!==old.face){
   // A stationary co-op animal may receive only a new facing in its packet.
   dir=dir.replace(/[EW]$/,face<0?'W':'E');
  }
  facing.set(u,{x:u.x,y:u.y,dir,face});
  return dir;
 }

 function paintBody(c,f,load,v){
   const p=baseParts(v);
   const back=v==='N'||v==='NE';
   if(back)paintCargo(c,p,load,v);
   paint(c,p,v,f);
   if(!back)paintCargo(c,p,load,v);
 }
 function paintCargo(c,p,load,v){
   if(!load)return;
   c.save();
   const mouth={
     E:[31.6,6.6], S:[p.ax,p.y+p.dh*.37],
     SE:[p.x+p.dw*.94,p.y+p.dh*.35],
     NE:[p.x+p.dw*.89,p.y+p.dh*.37], N:[p.ax,p.y+p.dh*.37]
   }[v];
   c.translate(...mouth);
   c.scale(.45,.45);
   drawLoad(c,load);
   c.restore();
 }
 // Only the portion beyond the native frame lives in this strip. This keeps
 // the original frame, silhouette, shadow, layering and root available to all
 // ordinary sprite callers. The world callback blits the strip in the same
 // depth slot immediately after the native frame.
 function cargoOverflow(load){
   if(cargoCache.has(load)){
     const stored=cargoCache.get(load);
     cargoCache.delete(load);
     cargoCache.set(load,stored);
     return stored;
   }
   const part=baseParts('E');
   const cv=mkCanvas(cargoWidth*K,h*K);
   const c=cv.getContext('2d',{willReadFrequently:true});
   c.scale(K,K);
   c.translate(-w,0);
   paintCargo(c,part,load,'E');
   const rgba=c.getImageData(0,0,cv.width,cv.height);
   for(let i=3;i<rgba.data.length;i+=4)rgba.data[i]=rgba.data[i]>=128?255:0;
   c.putImageData(rgba,0,0);
   cv.fine=K;
   cargoCache.set(load,cv);
   if(cargoCache.size>maxCargoEntries)cargoCache.delete(cargoCache.keys().next().value);
   return cv;
 }
 function sprite(f,load,view='E'){
   const [v,flip]=canonical(view), frame=f==null?null:((f|0)%12+12)%12;
   const key=[v,flip,frame,load||''].join('|');
   if(cache.has(key)){const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;}
   const cv=mkCanvas(w*K,h*K);
   const c=cv.getContext('2d',{willReadFrequently:true});
   c.scale(K,K);c.imageSmoothingEnabled=false;
   if(flip){c.translate(ax*2,0);c.scale(-1,1);}
   paintBody(c,frame,load,v);
   const pixels=c.getImageData(0,0,cv.width,cv.height);
   for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>=128?255:0;
   c.putImageData(pixels,0,0);
   cv.fine=K;cache.set(key,cv);
   if(cache.size>maxSpriteEntries)cache.delete(cache.keys().next().value);
   return cv;
 }
 api.ready=Promise.resolve();
 creatureSprite=function(kind,f,load,n,view){
   return kind==='wolf'?sprite(f,load,view):previousSprite(kind,f,load,n,view);
 };
 drawCreatureAt=function(c,kind,x,y,face,moving,phase,load,n,view='E'){
   if(kind!=='wolf')return previousAt.apply(this,arguments);
   const entity=Game.animals.find(a=>a.kind==='wolf'&&Math.round(a.x*TILE)===x&&Math.round(a.y*TILE+4)===y);
   const dir=heading(entity,face,view);
   const [v,flip]=canonical(dir);
   const result=previousAt(c,kind,x,y,flip?-1:1,moving,phase,load,n,v);
   if(v==='E'&&load){
     const strip=cargoOverflow(load);
     c.save();
     c.translate(x,y);
     if(flip)c.scale(-1,1);
     afBlit(c,strip,w-ax,-ay);
     c.restore();
   }
   return result;
 };
})();
