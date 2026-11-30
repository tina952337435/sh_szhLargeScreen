import { CreateLayer, destroy, globallevel, globalalign, map, labels, layers, setLayerToolTip,RemoveLayer, setMapZoom, mapZoomEnd} from "@/utils/ArcGis/MapComm.js";
import { groupBy, SetNull,validateAndClean,formatFlow } from "@/api/ComUnit.js";
import { ref, reactive, createVNode, defineAsyncComponent, h } from 'vue'
import Dialog from "@/api/utils/Dialog.js";
import dayjs from "dayjs";
import RiverLT from "@/assets/json/RiverLT2000.json";
import $ from "jquery";

import SHBJ from "@/assets/json/SHBJ.json";
import SHBJArea from "@/assets/json/SHBJArea.json";

import weiquURL from "@/assets/json/四片圩区2000.json"; //圩区

import xingzhengArea from "@/assets/json/上海市2000.json";

import WaterDistrict from "@/assets/json/上海市水利片区2000.json"; //水利片区(投影坐标)
import RiverBuffer from "@/assets/json/黄浦江苏州河2000.json"; //黄浦江+苏州河(吴淞江) buffer,投影坐标

var myData = [];

function onaddSWMark(evt) {
    var item = evt.graphic.attributes;
    if (SetNull(item) != "") {
        const ChildVue = defineAsyncComponent(() =>
            import("@/components/danzhan/sq/DanZHanSel.vue")
        );
        const props = {};
        props["stcd"] = item["stcd"]
        props["stime"] = dayjs(new Date(item["tm"])).add(-24, "hour").format("YYYY-MM-DD HH:mm:ss");
        props["etime"] = dayjs(dayjs(item["tm"]).format("YYYY-MM-DD HH:mm:ss"))
      .add(1, "hour")
      .format("YYYY-MM-DD HH:mm:ss");
        props["mtype"] = item["mtype"]
        props["type"] = "水位过程"
        Dialog.open({ title: item["stnm"], widh: 1500, heig: 700 }, h(ChildVue, props)).then(() => { console.log('弹窗关闭了') })
    }
    evt.preventDefault ? evt.preventDefault() : evt.returnValue = false;
}
function addSWMark(viw, strJson, stime, etime, switchChecked, layerId = "addSWMark",myClass,dan=false) {//dan=true时，说明需要按照站分类使用图标
    var WaterLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(WaterLayerGraphicLayer) != "") {
        WaterLayerGraphicLayer.clear(); //删除图层
        WaterLayerGraphicLayer.on("click", onaddSWMark);
        setLayerToolTip(WaterLayerGraphicLayer, "stnm", "upz,wrz,tmStr", "水位,警戒,时间");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehome",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow",
            "esri/layers/GraphicsLayer",
            "esri/geometry/webMercatorUtils", "esri/symbols/TextSymbol", "dojo/domReady!"
        ], function (Point, Graphic, MapTextPagehome, PictureMarkerSymbol, InfoTemplate, InfoWindow, GraphicsLayer,
            webMercatorUtils,
            TextSymbol) {
            var breakSymbol;
            $(".amap-ui-district-cluster-marker").remove();
            $(".LabelPlotBeautiful-container").remove();
            // destroy();
            if (strJson.length > 0) {
                for (var num = 0; num < strJson.length; num++) {
                    var item = strJson[num];
                    // console.error("add=======-------------", item)
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    }
                    item["divid"] = "SQ" + item["stcd"];
                    // var cls = " level_zc";
                    var cls = myClass==undefined||myClass==""?" level_all":" "+myClass;
                    breakSymbol = new PictureMarkerSymbol("/images/icon_51.png", 15, 30);
                    if(dan){
                        if(item.atcunit=="上海水文总站"){
                            breakSymbol = new PictureMarkerSymbol("/images/water/水位(正常).png", 12, 12);
                        }
                        else{
                            breakSymbol = new PictureMarkerSymbol("/images/water/共享水位(正常).png", 18, 18);
                        }
                    }
                    if (item.wrz && Number(item.upz) >= Number(item.wrz)&&Number(item.wrz)>0) {
                        if(dan){   
                            if(item.atcunit=="上海水文总站"){
                                breakSymbol = new PictureMarkerSymbol("/images/water/水位(超警).png", 12, 12);
                            }
                            else{
                                breakSymbol = new PictureMarkerSymbol("/images/water/共享水位(超警).png", 18, 18);
                            }
                         }else{  
                            breakSymbol = new PictureMarkerSymbol("/images/cheng2.png", 15, 30);
                         }
                        // cls = " level_wrz";
                    }
                    // 只有当 grz 存在，且 upz 大于等于 grz 时，才执行
                    if (item.grz && Number(item.upz) >= Number(item.grz)&&Number(item.grz)>0) {
                         if(dan){   
                            if(item.atcunit=="上海水文总站"){
                                breakSymbol = new PictureMarkerSymbol("/images/water/水位(超保).png", 12, 12);
                            }
                            else{
                                breakSymbol = new PictureMarkerSymbol("/images/water/共享水位(超保).png", 18, 18);
                            }
                         }else{                            
                           breakSymbol = new PictureMarkerSymbol("/images/hong.png", 15, 30);
                         }
                        // cls = " level_grz";
                    }
                    var point = new Point({
                        "x": item.lgtd,
                        "y": item.lttd,
                        "spatialReference": {
                            "wkid": 4326
                        }
                    });

                    var textStr = "";
                    if (item.stnm != undefined) {
                        textStr += item.stnm + "@";
                    }
                    item.upz = validateAndClean(item.upz);
                    item.dwz = validateAndClean(item.dwz);
                    item.grz = validateAndClean(item.grz);
                    item.wrz = validateAndClean(item.wrz);
                    item.tmStr=item.tm!=undefined?dayjs(item.tm).format("MM-DD HH:mm"):"-";

                    if (item.upz != "" && item.dwz != "") {
                        textStr += item.upz + "/" + item.dwz;
                    }
                    else if (item.upz != "") {
                        textStr +=item.upz;
                    }
                    else if (item.dwz != "") {
                        textStr += item.dwz;
                    }
                    if(item.stnm=="虹桥"){
                        
                    console.error(item.upz,item.dwz);
                    }
                    if(item.upz == "" && item.dwz == "")
                    {//缺测
                        if(dan){   
                            if(item.atcunit=="上海水文总站"){
                                breakSymbol = new PictureMarkerSymbol("/images/water/水位(缺测).png", 16, 16);
                            }
                            else{
                                breakSymbol = new PictureMarkerSymbol("/images/water/共享水位(缺测).png", 22, 22);
                            }
                         }else{ 
                            breakSymbol = new PictureMarkerSymbol("/images/water_qc.png", 15, 30);
                         }
                    }
                    var oneAlign = "top";
                    if (SetNull(item["dir"]) != "") {
                        oneAlign = item["dir"];
                    }
                    if (switchChecked) {
                        var label = new MapTextPagehome(map, point, item, textStr, globallevel, oneAlign, cls, 0);
                        labels.push(label);
                    }
                    var graphic = new Graphic(point, breakSymbol, item, null);
                    WaterLayerGraphicLayer.add(graphic);
                }
                // console.error(item.mapsize,"add=======-------------", map.getLevel())
                setMapZoom(WaterLayerGraphicLayer, map.getLevel(), "SQ", "stcd", switchChecked);
                mapZoomEnd(WaterLayerGraphicLayer, null, "SQ", "stcd", switchChecked);
            }
        })
    }, 100)

}
function onaddYLMark(evt) {
    var item = evt.graphic.attributes;
    // console.error("onaddSWMark", evt, item)
    if (SetNull(item) != "") {
        const ChildVue = defineAsyncComponent(() =>
            import("@/components/danzhan/sq/DanZHanSel.vue")
        );
        // console.error("单站过程", item);
        const props = {};
        props["stcd"] = item["stcd"]
        var nowTM = new Date();
        var tempStime =item.stime!=undefined?item.stime:dayjs(nowTM).add(-3, "HOUR").format("YYYY-MM-DD HH:00:00");
        var tempEtime = item.etime!=undefined?item.etime:dayjs(nowTM).add(1, "HOUR").format("YYYY-MM-DD HH:00:00");
        props["stime"] = tempStime;
        props["etime"] = tempEtime;
        props["mtype"] = item["mtype"]
        props["type"] = "降雨过程"
        //ChildVue为弹窗中嵌入的slot
        Dialog.open({ title: item["stnm"], widh: 1500, heig: 700 }, h(ChildVue, props)).then(() => { console.log('弹窗关闭了') })

    }
    evt.preventDefault ? evt.preventDefault() : evt.returnValue = false;
}
function addYLMark(viw, strJson, stime, etime, switchChecked) {
    var arr = strJson;
    var layerId = "addYLMark";
    var RainLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(RainLayerGraphicLayer) != "") {
        RainLayerGraphicLayer.clear(); //删除图层
        try {
            RainLayerGraphicLayer.off("click", onaddYLMark)
        } catch (error) {

        }
        RainLayerGraphicLayer.on("click", onaddYLMark);
        setLayerToolTip(RainLayerGraphicLayer, "stnm", "drp,addvnm", "雨量,分区");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/map", "esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehome",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow", "esri/symbols/SimpleMarkerSymbol", "esri/Color",
            "esri/layers/GraphicsLayer", "esri/SpatialReference", "esri/geometry/webMercatorUtils", "dojo/domReady!"
        ], function (Map, Point, Graphic, MapTextPagehome, PictureMarkerSymbol, InfoTemplate, InfoWindow, SimpleMarkerSymbol, Color,
            GraphicsLayer, SpatialReference, webMercatorUtils) {
            $(".amap-ui-district-cluster-marker").remove();
            $(".rainText").remove();
            // destroy();
            if (arr.length > 0) {
                var breakSymbol;
                for (var i = 0; i < arr.length; i++) {
                    var item = arr[i];
                    item.stime=stime;
                    item.etime=etime;
                    var f = parseFloat(item.drp);
                    var cls = "rainText";
                    var pUrl = "/images/rain/";
                    var imgUrl = "";
                    if (f >= 200.0) {
                        if(item.atcunit=="上海水文总站"){
                          imgUrl = "d_black.png";
                        }
                        else{
                            imgUrl = "200.png";
                        }
                    }
                    else if (f >= 100.0) {
                        if(item.atcunit=="上海水文总站"){
                            imgUrl = "d_red.png";
                        }
                        else{
                            imgUrl = "100.png";
                        }
                    }
                    else if (f >= 50.0) {
                        if(item.atcunit=="上海水文总站"){
                            imgUrl = "d_yellow.png";
                        }
                        else{
                            imgUrl = "50.png";
                        }
                    }
                    else if (f >= 25.0) {
                        if(item.atcunit=="上海水文总站"){
                            imgUrl = "d_blue.png";
                        }
                        else{
                            imgUrl = "25.png";
                        }
                    }
                    else if (f >= 10.0) {
                        if(item.atcunit=="上海水文总站"){
                            imgUrl = "d_sky.png";
                        }
                        else{
                            imgUrl = "10.png";
                        }
                    }
                    else if (f > 0.0) {
                        if(item.atcunit=="上海水文总站"){
                            imgUrl = "d_grey.png";
                        }
                        else{
                            imgUrl = "5.png";
                        }
                    }
                    else {
                        if(item.atcunit=="上海水文总站"){
                            imgUrl = "d_white.png";
                        }
                        else{
                            imgUrl = "0.png";
                        }
                    }
                    var _width=14,_height=18;
                    if(item.atcunit=="上海水文总站"){
                        _width=12;
                        _height=16;
                    }
                    else{
                         _width=12;
                         _height=12;
                    }
                    breakSymbol = new PictureMarkerSymbol(pUrl + imgUrl, _width, _height);

                    if (breakSymbol == "") continue;
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    } else {
                        var point = new Point(arr[i].lgtd, arr[i].lttd, new SpatialReference({
                            wkid: 4326
                        }));
                        var _align = "bottom";
                        if (SetNull(item["dir"]) != "") {
                            _align = item["dir"];
                        }
                        
                        var textStr =arr[i].stnm
                        if(Number(arr[i].drp)>0){
                            textStr+="@" +Number(arr[i].drp).toFixed(1);
                        }

                        if (switchChecked) {
                            var label = new MapTextPagehome(map, point, item, textStr, globallevel, _align, cls,
                                12);
                            labels.push(label);
                        }
                        var graphic = new Graphic(point, breakSymbol, item, null);
                        RainLayerGraphicLayer.add(graphic);
                    }
                }
                // console.error(item.mapsize,"add=======-------------", map.getLevel())
                setMapZoom(RainLayerGraphicLayer, map.getLevel(), "YQ", "stcd", switchChecked);
                mapZoomEnd(RainLayerGraphicLayer, null, "YQ", "stcd", switchChecked);
            }

        });
    }, 100)
}
function onaddGQMark(evt) {
    var item = evt.graphic.attributes;
    if (SetNull(item) != "") {
        const ChildVue = defineAsyncComponent(() =>
            import("@/components/danzhan/gq/DanZHanSel.vue")
        );
        const props = {};
        props["stcd"] = item["stcd"];
        props["stnm"] = item["stnm"];
        props["stime"] =dayjs(new Date(item["tm"])).add(-24, "hour").format("YYYY-MM-DD HH:mm:ss");
        props["etime"] = dayjs(new Date(item["tm"])).add(1, "hour").format("YYYY-MM-DD HH:mm:ss");
        props["item"] = item;
        //ChildVue为弹窗中嵌入的slot
        Dialog.open({ title: item["stnm"], widh: 1400, heig: 800 }, h(ChildVue, props)).then(() => { console.log('弹窗关闭了') })

    }
    evt.preventDefault ? evt.preventDefault() : evt.returnValue = false;
}
function addGQMark(strJson, switchChecked) {
    var layerId = "addGQMark";
    var pondLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(pondLayerGraphicLayer) != "") {
        pondLayerGraphicLayer.clear(); //删除图层
        // console.error("pondLayerGraphicLayer", pondLayerGraphicLayer)
        try {
            pondLayerGraphicLayer.off("click", onaddGQMark)
        } catch (error) {

        }
        pondLayerGraphicLayer.on("click", onaddGQMark);
        setLayerToolTip(pondLayerGraphicLayer, "stnm", "shikuang,upzdwz,tms", "实况,闸上/闸下水位,时间");
    }


    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextNew",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow",
            "esri/layers/GraphicsLayer",
            "esri/geometry/webMercatorUtils", "esri/symbols/TextSymbol", "dojo/domReady!"
        ], function (Point, Graphic, MapTextNew, PictureMarkerSymbol, InfoTemplate, InfoWindow, GraphicsLayer,
            webMercatorUtils,
            TextSymbol) {
            var breakSymbol;
            $(".lightGQ").remove();

            destroy();
            if (strJson.length > 0) {
                for (var num = 0; num < strJson.length; num++) {
                    var item = strJson[num];
                    item["divid"] = "GQ" + item["stcd"];
                    if (SetNull(item.lgtd) == "" && SetNull(item.lttd) == "") {
                        continue;
                    }
                    item.tms = dayjs(item.tm).format("YYYY-MM-DD HH:mm:ss");
                    item.upzdwz=item.upz+"/"+item.dwz;
                    var point = new Point({ "x": item.lgtd, "y": item.lttd, "spatialReference": { "wkid": 4326 } });
                    var imgUrl = "";
                    if (item.omcn == 1) {
                        imgUrl = "/images/gqgc/z_green_1.png";
                    }
                    else if (item.omcn == 0) {
                        imgUrl = "/images/gqgc/z_red_1.png";
                    }
                    else {
                        imgUrl = "/images/gqgc/z_blur_1.png";
                    }
                    breakSymbol = new PictureMarkerSymbol(imgUrl, 17, 10);
                    var objID = "gqColor" + item.stcd;
                    var cls = " lightGQ ' id='" + objID + "";
                    var _align = " bottom "
                    var strTitle2 = "";
                    if (SetNull(item.stnm) != "") {
                        strTitle2 += '<div class="textNameGQ">' + item.stnm + '</div>';
                    }
                    if (item.imageUrls.length > 0) {
                        for (var j = 0; j < item.imageUrls.length; j++) {
                            strTitle2 += '<img src="' + item.imageUrls[j] + '" style="height:20px;margin-left:5px; vertical-align:middle;display:inline-block;">'
                        }
                    }
                    if (switchChecked == true) {
                        var label2 = new MapTextNew(map, point, strJson[num], strTitle2, globallevel, _align, cls, 12);
                        labels.push(label2);
                    }

                    var graphic = new Graphic(point, breakSymbol, strJson[num], null);
                    pondLayerGraphicLayer.add(graphic);
                }

                setMapZoom(pondLayerGraphicLayer, map.getLevel(), "GQ", "stcd", switchChecked);
                mapZoomEnd(pondLayerGraphicLayer, null, "GQ", "stcd", switchChecked);
            }
        })
    }, 100)
}
function addSLMark(strJson, switchChecked) {
    var arr = strJson;
    var layerId = "addSLMark";
    var SLLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(SLLayerGraphicLayer) != "") {
        SLLayerGraphicLayer.clear(); //删除图层
        setLayerToolTip(SLLayerGraphicLayer, "stnm", "accpw,accdw", "入境水量(万m³),出境水量(万m³)");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/map", "esri/geometry/Point",
            "esri/graphic",
            "myJs/MapText",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow", "esri/symbols/SimpleMarkerSymbol", "esri/Color",
            "esri/layers/GraphicsLayer", "esri/SpatialReference", "esri/geometry/webMercatorUtils", "dojo/domReady!"
        ], function (Map, Point, Graphic, MapText, PictureMarkerSymbol, InfoTemplate, InfoWindow, SimpleMarkerSymbol, Color,
            GraphicsLayer, SpatialReference, webMercatorUtils) {
            $(".amap-ui-district-cluster-marker").remove();
            destroy();
            if (arr.length > 0) {
                for (var i = 0; i < arr.length; i++) {
                    var item = arr[i];
                    if (SetNull(item.lgtd) == "" || SetNull(item.lttd) == "") {
                        continue;
                    }
                    item.lgtd = item.lgtd;
                    item.lttd = item.lttd;
                    var _LGTD = item.lgtd;
                    var _LTTD = item.lttd;
                    var cls = "waterText gcText";
                    var angle = 0, _angle = 0;
                    var _align = " bottom ";
                    if (item.stnm.indexOf('阳澄淀泖区') > -1) {
                        // _LGTD = _LGTD + 0.02;
                        _LTTD = _LTTD + 0.03;
                        _align = "left";
                        angle = 90;
                        _angle = -90;
                    }
                    else if (item.stnm.indexOf('太湖') > -1||item.stnm.indexOf('太北太南片') > -1) {
                        _LGTD = _LGTD - 0.02;
                        _LTTD = _LTTD + 0.030;
                        _align = "left";
                        angle = 45;
                        _angle = 225;//入境水量
                    }
                    else if (item.stnm.indexOf('长江') > -1) {
                        _LGTD = _LGTD - 0.02;
                        _LTTD = _LTTD + 0.030;
                        _align = "right";
                        angle = 45;
                        _angle = 225;//入境水量
                    }
                    else if (item.stnm.indexOf('浦东') > -1) {
                        _LGTD = _LGTD - 0.03;
                        _LTTD = _LTTD - 0.015;
                        _align = "right";
                        angle = 135;
                        _angle =315;
                    }
                    else if (item.stnm.indexOf('浏河') > -1) {
                        _LGTD = _LGTD - 0.03;
                        _LTTD = _LTTD - 0.015;
                        _align = "left";
                        angle = 135;
                        _angle =315;
                    }
                    var _slInfo = "<span style='color:#FFFFFF !important;opacity: 0.9 !important;line-height:18px;'>入境水量：" + item.accpw + "</span></br>";
                    // if (Number(item.accpw) <= 0) {
                    //     _slInfo = "";
                    // }
                    // if (Number(item.accdw) > 0) {
                        _slInfo += "<span style='color:#FFFFFF !important;opacity: 0.9 !important;line-height:18px;'>出境水量：" + item.accdw + "</span>";
                    // }
                    var point = new Point(arr[i].lgtd, arr[i].lttd, new SpatialReference({ wkid: 4326 }));
                    var _point = new Point({ "x": _LGTD, "y": _LTTD, "spatialReference": { "wkid": 4326 } });

                    var textStr1 = "<div style='padding: 4px 10px;'>";
                    textStr1 += "<div style='height: 20px;font-size: 15px;font-family: Microsoft YaHei, Microsoft YaHei-Regular;font-weight: 400;text-align: LEFT;color: #00a3ff;line-height: 20px;'>";
                    textStr1 += item.stnm;
                    textStr1 += "</div>"
                    textStr1 += "<div style='margin-top: 5px;opacity: 0.8;font-size: 14px;font-family: Microsoft YaHei, Microsoft YaHei-Regular;font-weight: 400;text-align: LEFT;color: rgba(255,255,255,0.90);'>";
                    textStr1 += _slInfo;
                    textStr1 += "</div>";
                    textStr1 += "</div>";
                    if (switchChecked == true) {
                        var label = new MapText(map, point, item, textStr1, globallevel, _align, cls, 12);
                        labels.push(label);
                    }

                    var breakSymbolOut = new PictureMarkerSymbol("/images/outInfo.png", 33, 87);
                    breakSymbolOut.angle = angle;
                    var graphic = new Graphic(point, breakSymbolOut, arr[i], null);
                    SLLayerGraphicLayer.add(graphic);

                    var breakSymbolIn = new PictureMarkerSymbol("/images/inInfo.png", 33, 87);
                    breakSymbolIn.angle = _angle;
                    var graphic = new Graphic(_point, breakSymbolIn, arr[i], null);
                    SLLayerGraphicLayer.add(graphic);
                }
            }

        });
    }, 100)
}
function onaddYBSWMark(evt) {
    var item = evt.graphic.attributes;
    if (SetNull(item) != "") {
        const ChildVue = defineAsyncComponent(() =>
            import("@/components/danzhan/yb/DanZHanSelYB.vue")
        );
        const props = {};
        props["dd_id"] = item["dd_id"];
        props["stcd"] = item["stcd"]
        props["stime"] = item["stime"]
        props["etime"] = item["etime"]
        props["mtype"] ="1"
        console.error('item',item,'props',props);
        //ChildVue为弹窗中嵌入的slot
        Dialog.open({ title: item["stnm"] + "水位过程线", widh: 1500, heig: 700 }, h(ChildVue, props)).then(() => { console.log('弹窗关闭了') })

    }
    evt.preventDefault ? evt.preventDefault() : evt.returnValue = false;
}
function addYBSWMark(strJson, DD_ID, stime, etime, switchChecked) {
    var layerId = "addYBSWMark";
    var YBWaterLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(YBWaterLayerGraphicLayer) != "") {
        YBWaterLayerGraphicLayer.clear(); //删除图层
        try {
            YBWaterLayerGraphicLayer.off("click", onaddYBSWMark)
        } catch (error) { }
        YBWaterLayerGraphicLayer.on("click", onaddYBSWMark);
        setLayerToolTip(YBWaterLayerGraphicLayer, "stnm", "data,tm", "水位,时间");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehome",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow",
            "esri/layers/GraphicsLayer",
            "esri/geometry/webMercatorUtils", "esri/symbols/TextSymbol", "dojo/domReady!"
        ], function (Point, Graphic, MapTextPagehome, PictureMarkerSymbol, InfoTemplate, InfoWindow, GraphicsLayer, webMercatorUtils, TextSymbol) {
            var breakSymbol;
            $(".amap-ui-district-cluster-marker").remove();
            destroy();
            if (strJson.length > 0) {
                // console.error('strJson',strJson);
                for (var num = 0; num < strJson.length; num++) {
                    var item = strJson[num];
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    }
                    item.dd_id = DD_ID;
                    item.stime = stime;
                    item.etime = etime;
                    var cls = " level_all";
                    breakSymbol = new PictureMarkerSymbol("/images/icon_51.png", 15, 30);
                    if (item.wrz != undefined) {
                        if (Number(item.data) >= Number(item.wrz)&&Number(item.wrz)>0) {
                            breakSymbol = new PictureMarkerSymbol("/images/cheng2.png",15, 30);
                            // cls = " level_wrz";
                        }
                    }
                    if (item.grz != undefined) {
                        // console.error(item.stnm,'item.grz',item.grz,item.data);
                        if (Number(item.data) >= Number(item.grz)&&Number(item.grz)>0) {
                            breakSymbol = new PictureMarkerSymbol("/images/hong.png", 15, 30);
                            // cls = " level_grz";
                        }
                    }  

                    var point = new Point({
                        "x": item.lgtd,
                        "y": item.lttd,
                        "spatialReference": {
                            "wkid": 4326
                        }
                    });

                    var textStr = "";

                    if (item.stnm != undefined) {
                        textStr += item.stnm + "@";
                    }
                    if (SetNull(item.data) != "") {
                        if (Number(item.data) > 0) {
                        }
                        else {
                            item.data = "";
                        }
                    }
                    if (SetNull(item.dwz) != "") {
                        if (Number(item.dwz) > 0) {
                        }
                        else {
                            item.dwz = "";
                        }
                    }
                    if (SetNull(item.data) != "" && SetNull(item.dwz) != "") {
                        textStr += item.data + "/" + item.dwz;
                    }
                    else if (SetNull(item.data) != "") {
                        textStr += item.data;
                    }
                    else if (SetNull(item.dwz) != "") {
                        textStr += "—/" + item.dwz;
                    }
                    // console.error("addSWMa@@@@@@@@rk", textStr, item, point, globallevel)
                    var oneAlign = "top";
                    if (SetNull(item["dir"]) != "") {
                        oneAlign = item["dir"];
                    }

                    // console.error("oneAlign======", oneAlign,item.lgtd,item.lttd)
                    item.stime=stime;
                    item.etime=etime;
                    if (switchChecked == true) {
                        var label = new MapTextPagehome(map, point, item, textStr, globallevel, oneAlign, cls, 12);
                        labels.push(label);
                    }
                    var graphic = new Graphic(point, breakSymbol, item, null);
                    YBWaterLayerGraphicLayer.add(graphic);
                }
            }
        })
    }, 100)

}
function onaddLLMark(evt) { 
    var item = evt.graphic.attributes;
    if (SetNull(item) != "") {
        const ChildVue = defineAsyncComponent(() =>
            import("@/components/danzhan/sq/DanZHanSel.vue")
        );
        const props = {};
        props["stcd"] = item["stcd"]
        props["stime"] ="";
        props["etime"] = item["tm"]
        props["mtype"] = item["mtype"]
        props["type"] = "流量过程"
        Dialog.open({ title: item["stnm"], widh: 1500, heig: 700 }, h(ChildVue, props)).then(() => { console.log('弹窗关闭了') })
    }
    evt.preventDefault ? evt.preventDefault() : evt.returnValue = false;
}
function addLLMark(strJson, switchChecked) {
    var arr = strJson;
    var layerId = "addLLMark";
    var LLLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(LLLayerGraphicLayer) != "") {
        LLLayerGraphicLayer.clear(); //删除图层
        try {
            LLLayerGraphicLayer.off("click", onaddLLMark)
        } catch (error) {

        }
        LLLayerGraphicLayer.on("click", onaddLLMark);
        setLayerToolTip(LLLayerGraphicLayer, "stnm", "q,rvnm,tm", "流量,河道,时间");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehome",
            "esri/symbols/PictureMarkerSymbol",
             "esri/SpatialReference","dojo/domReady!"
        ], function (Point, Graphic, MapTextPagehome, PictureMarkerSymbol,SpatialReference) {
            $(".gcText").remove();
            // destroy();
            if (arr.length > 0) {
                var breakSymbol;
                for (var i = 0; i < arr.length; i++) {
                    var item = arr[i];
                    item.lgtd = item.lgtd;
                    item.lttd = item.lttd;
                    item["divid"] = "LL" + item["stcd"];
                    var angle = 0;
                    var _align = "bottom";
                    if(SetNull(item.dir)!=""){
                        _align=item.dir;
                    }

                    var cls = "gcText";
                    var q = formatFlow(item["q"]);
                    if (SetNull(item.rotate)!="") {
                        angle = parseInt(item.rotate);
                        if(q!="—"){
                            if( Number(q)<0){
                                angle=180+angle;
                            }
                        }
                        angle=angle+180;//图片箭头是向下的
                    }
                    var _width=10,_height=60;
                    var imgUrl = "/images/fl_y.gif";
                    if(item.atcunit!="上海水文总站"){
                         imgUrl = "/images/LL.png";
                         _width=18;
                        _height=18;
                    }
                    else{                    
                        if (SetNull(item.q) == "") {//没流量
                            angle=0;
                            imgUrl = "/images/tgtqtingzhi.svg";
                            _width=18;
                            _height=18;
                        }
                        if (SetNull(item.tm) == "") {//缺测
                            angle=0;
                            imgUrl = "/images/tgtqarrowtz.svg";
                            _width=18;
                            _height=18;
                        }
                    }
                    breakSymbol = new PictureMarkerSymbol(imgUrl, _width, _height);
                    breakSymbol.angle = angle;

                    if (breakSymbol == "") continue;
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    } else {
                        var point = new Point(arr[i].lgtd, arr[i].lttd, new SpatialReference({
                            wkid: 4326
                        }));
                        var textStr = item.stnm + "@";
                        textStr += q;
                        if (switchChecked) {
                            var label = new MapTextPagehome(map, point, arr[i], textStr, globallevel, _align, cls,
                                12);
                            labels.push(label);
                        }
                        var graphic = new Graphic(point, breakSymbol, arr[i], null);
                        LLLayerGraphicLayer.add(graphic);
                    }
                }

                setMapZoom(LLLayerGraphicLayer, map.getLevel(), "LL", "stcd", switchChecked);
                mapZoomEnd(LLLayerGraphicLayer, null, "LL", "stcd", switchChecked);
            }

        });
    }, 100)
}
// 流态
function readJosn() {
    var layerId = "centerLineGraphicLayer";
    var centerLineGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(centerLineGraphicLayer) != "") {
        centerLineGraphicLayer.clear(); //删除图层
    }
    setTimeout(function () {
        require(["esri/geometry/Point",
            "esri/geometry/Polyline",
            "esri/geometry/Extent",
            "esri/graphic",
            "esri/Color",
            "esri/layers/GraphicsLayer",
            "esri/symbols/CartographicLineSymbol",
            "esri/symbols/SimpleLineSymbol",
            "esri/geometry/Polygon",
            "esri/symbols/SimpleFillSymbol",
        ], function (Point, Polyline, Extent, Graphic, Color, GraphicsLayer, CartographicLineSymbol,
            SimpleLineSymbol, Polygon, SimpleFillSymbol) {
            var features = RiverLT.features;
            // console.error("features", features)
            var ListArr = [];
            features.forEach(function (feature) {
                var coordinates = feature.coordinates;
                if (coordinates.length > 0) {
                    for (var num = 0; num < coordinates.length; num++) {
                        if (coordinates[num].length > 3) {
                            for (var II = 0; II < coordinates[num].length; II++) {
                                coordinates[num][II][0] = Number(coordinates[num][II][0]);
                                coordinates[num][II][1] = Number(coordinates[num][II][1]);
                            }
                        } else {
                            coordinates[num][0] = Number(coordinates[num][0]);
                            coordinates[num][1] = Number(coordinates[num][1]);
                        }

                    }
                }

                var area = new Polyline(coordinates);
                var properties = feature.properties;
                var lineSymbol = new SimpleLineSymbol(
                    SimpleLineSymbol.STYLE_SOLID,
                    new Color([8,238,238, .6]), 3);
                var gra = new Graphic(area, lineSymbol);
                gra.attributes = properties;
                var ddID = "";
                centerLineGraphicLayer.add(gra);
            });
            $.data(myData, "ListArr", ListArr);
            loadSVG();
        });
    }, 100)
}
function loadSVG() {
    // console.error('loadSVG', 1);
    let paths = document.querySelectorAll('#centerLineGraphicLayer_layer path');
    paths = Array.prototype.slice.call(paths);
    let style = ``;
    var swData = [];
    if (swData == null) {
        return;
    }
    var _result = [], ListArr = [];
    var strSTCD = $.data(myData, "ListArr");
    // if (strSTCD.length > 0) {
    for (var numII = 0; numII < paths.length; numII++) {
        var _stnm = "";//strSTCD[numII];
        var FX = 1;
        var ENNM = "";
        if (paths.length > numII && paths.length > 0) {
            var path = paths[numII];
            path.setAttribute('id', 'path-' + numII);
            var pathName = _stnm;
            let length = path.getTotalLength();
            let speed = 30;//length / 50;
            let speed1 = length / 15;
            let CAR_SIZE = 15;
            if (length < 50) {
                speed = 5;
            } else {
                speed = (length / 50) * 1 + 5;
            }
            speed = (length / 50) * 2 + 5;

            var t1, t2;
            t1 = length;
            t2 = 0;
            if (FX < 0) {
                t1 = 0, t2 = length;
            }
            style += ` #path-${numII}{
                                stroke-dasharray: ${CAR_SIZE}, ${length / speed1};
                                stroke-dashoffset: ${length};
                                animation: dash_${ENNM} ${speed}s linear infinite;
                            }

                            @keyframes dash_${ENNM} {
                                from {
                                stroke-dashoffset:  ${t1};
                                }
                                to {
                                stroke-dashoffset: ${t2};
                                }
                            }
                            @keyframes dash {
                                to {
                                stroke-dashoffset: 0;
                                }
                            }`
            // var svgTemp = shuzidatingRiverSVG.filter(function (e) {
            //     return e.ENNM == pathName;
            // });
            // if (svgTemp.length > 0) {
            //     item = svgTemp[0];
            //     if (item != undefined) {
            //         ENNM = item.ENNM;
            //         if (ENNM.indexOf("吴淞江") > -1 || ENNM == "苏州河" || ENNM == "太浦河直流12" || ENNM == "太浦河直流13" || ENNM == "太浦河直流14" || ENNM == "太浦河直流15" || ENNM == "太浦河直流11" || ENNM == "太浦河直流10" || ENNM == "太浦河直流9"
            //             || ENNM == "太浦河直流8" || ENNM == "太浦河直流7" || ENNM == "太浦河直流6" || ENNM == "太浦河直流5" || ENNM == "太浦河直流4" || ENNM == "太浦河直流3" || ENNM == "太浦河直流2" || ENNM == "太浦河直流1"
            //             || ENNM == "杨林塘" || ENNM == "青阳港" || ENNM == "金鸡河" || ENNM == "浏河前" || ENNM == "娄江-浏河" || ENNM == "张家港" || ENNM == "长山河" || ENNM == "盐官下河" || ENNM == "冶长泾" || ENNM == "永昌泾" || ENNM == "京杭运河（嘉兴）") {
            //             continue;
            //         }
            //         if (item.ENNM != "太浦河" && item.ENNM != "黄浦江") {
            //             if (item.SSTCD != undefined) {
            //                 if (swData != null) {
            //                     var sz = 0, xz = 0;
            //                     var swDataTemp = swData.filter(function (e) {
            //                         return e.STCD == item.SSTCD;
            //                     });
            //                     if (swDataTemp.length > 0) {
            //                         sz = swDataTemp[0].Z != "" ? Number(swDataTemp[0].Z) : 0;
            //                     }
            //                     swDataTemp = swData.filter(function (e) {
            //                         return e.STCD == item.ESTCD;
            //                     });
            //                     if (swDataTemp.length > 0) {
            //                         xz = swDataTemp[0].Z != "" ? Number(swDataTemp[0].Z) : 0;
            //                     }
            //                     if (sz < xz) {
            //                         FX = -1;//下游水位高于上游水位，方向反
            //                     }

            //                 }
            //             }
            //         }
            //         else {
            //             FX = -1;

            //             if (ENNM == "东苕溪导流" || ENNM == "机坊港" || ENNM == "黄浦江") {
            //                 FX = 1;
            //             }
            //         }
            //         if (ENNM == "京杭运河" || ENNM == "京杭运河（老）" || ENNM == "京杭运河(" || ENNM == "京杭运河1" || ENNM == "太浦河" || ENNM == "太浦闸" || ENNM == "十一圩港" || ENNM == "望虞河" || ENNM == "" || ENNM == "金鸡河" || ENNM == "东苕溪导流" || ENNM == "太浦河直流16" || ENNM == "张家港" || ENNM == "杨林塘" || ENNM == "机坊港" || ENNM == "青阳港" || ENNM == "永昌泾" || ENNM == "冶长泾" || ENNM == "浏河前" || ENNM == "娄江-浏河" || ENNM == "新孟河4" || ENNM == "西苕溪" || ENNM == "旄儿港") {
            //             FX = -1;
            //         } else if (ENNM == "京杭运河（嘉兴）" || ENNM == "新孟河" || ENNM == "新孟河2" || ENNM == "黄浦江" || ENNM == "太滆运河" || ENNM == "漕桥河" || ENNM == "新孟河3") {
            //             FX = 1;
            //         }
            //         let length = path.getTotalLength();
            //         let speed = 30;//length / 50;
            //         let speed1 = length / 15;
            //         let CAR_SIZE = 15;
            //         if (length < 50) {
            //             speed = 5;
            //         } else {
            //             speed = (length / 50) * 1 + 5;
            //         }
            //         speed = (length / 50) * 2 + 5;

            //         var t1, t2;
            //         t1 = length;
            //         t2 = 0;
            //         if (FX < 0) {
            //             t1 = 0, t2 = length;
            //         }
            //         style += `.div_${ENNM} {
            //                 stroke-dasharray: ${CAR_SIZE}, ${length / speed1};
            //                 stroke-dashoffset: ${length};
            //                 animation: dash_${ENNM} ${speed}s linear infinite;
            //             }

            //             @keyframes dash_${ENNM} {
            //                 from {
            //                 stroke-dashoffset:  ${t1};
            //                 }
            //                 to {
            //                 stroke-dashoffset: ${t2};
            //                 }
            //             }
            //             @keyframes dash {
            //                 to {
            //                 stroke-dashoffset: 0;
            //                 }
            //             }`

            //     }
            // } else { }
        }
        // else {
        //     if (_stnm != "") {
        //         style += `  .div_${ENNM} {
        //                   stroke-dasharray: none !important; 
        //                 } `
        //     }

        // }
    }
    // }
    const sheet = document.createElement('style');
    sheet.id = "myStyleID";
    sheet.innerHTML = style;
    document.head.appendChild(sheet);
    // console.error("3", document.head);
}
function addDWMark(strJson, switchChecked, layerId = "addDWMark") {
    var zwdwLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(zwdwLayerGraphicLayer) != "") {
        zwdwLayerGraphicLayer.clear(); //删除图层
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehome",
            "esri/symbols/PictureMarkerSymbol", "dojo/domReady!"
        ], function (Point, Graphic, MapTextPagehome, PictureMarkerSymbol) {
            var breakSymbol;
            $(".amap-ui-district-cluster-marker").remove();
            destroy();
            if (strJson.length > 0) {
                for (var num = 0; num < strJson.length; num++) {
                    var item = strJson[num];
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    }
                    var cls = "rainText";
                    breakSymbol = new PictureMarkerSymbol("/images/shuiwenunit.png", 30, 28);
                    var point = new Point({
                        "x": item.lgtd,
                        "y": item.lttd,
                        "spatialReference": {
                            "wkid": 4326
                        }
                    });

                    var textStr = "";
                    if (item.name != undefined) {
                        textStr += "@" + item.name;
                    }
                    var oneAlign = "bottom";
                    if (switchChecked) {
                        var label = new MapTextPagehome(map, point, item, textStr, globallevel, oneAlign, cls, -30);
                        labels.push(label);
                    }
                    var graphic = new Graphic(point, breakSymbol, item, null);
                    zwdwLayerGraphicLayer.add(graphic);

                }
            }
        })
    }, 100)
}
function addBJLLMark(strJson, switchChecked) {
    var arr = strJson;
    var layerId = "addBJLLMark";
    var BJLLLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(BJLLLayerGraphicLayer) != "") {
        BJLLLayerGraphicLayer.clear(); //删除图层
        try {
            BJLLLayerGraphicLayer.off("click", onaddLLMark)
        } catch (error) {

        }
        BJLLLayerGraphicLayer.on("click", onaddLLMark);
        setLayerToolTip(BJLLLayerGraphicLayer, "stnm", "q,sl", "流量@m³/s,水量@万方");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/map", "esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehomeSWZZ",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow", "esri/symbols/SimpleMarkerSymbol", "esri/Color",
            "esri/layers/GraphicsLayer", "esri/SpatialReference", "esri/geometry/webMercatorUtils", "dojo/domReady!"
        ], function (Map, Point, Graphic, MapTextPagehomeSWZZ, PictureMarkerSymbol, InfoTemplate, InfoWindow, SimpleMarkerSymbol, Color,
            GraphicsLayer, SpatialReference, webMercatorUtils) {
            $(".amap-ui-district-cluster-marker").remove();
            // destroy();
            if (arr.length > 0) {
                var breakSymbol;
                for (var i = 0; i < arr.length; i++) {
                    var item = arr[i];
                    var angle = 0;
                    var _align = "bottom";

                    var cls = "level_ll";
                    var q = SetNull(item["q"]) != "" ? Number(item["q"]).toFixed(1) : "—";
                    var imgUrl = "/images/fl_p.gif";
                    if (q > 0) {
                        angle = -135;
                    }
                    if ("黄渡,东大盈水闸".indexOf(item.stnm) > -1) {
                        angle = -90;
                        imgUrl = "/images/fl_y.gif";
                    }
                    else if ("松浦大桥,蒋古渡".indexOf(item.stnm) > -1) {
                        angle = -135;
                    }
                    else if ("河祝".indexOf(item.stnm) > -1) {
                        angle = -45;
                        _align = "top";
                        imgUrl = "/images/fl_y.gif";
                    }
                    else if ("练塘,东团".indexOf(item.stnm) > -1) {
                        angle = -90;
                        _align = "right";
                        if (item.stnm == "东团") {
                            _align = "bottom";
                        }
                        imgUrl = "/images/fl_y.gif";
                    }
                    else if ("西大盈水闸,盐铁北闸,孙浜套闸,新泾套闸".indexOf(item.stnm) > -1) {
                        angle = -45;
                        imgUrl = "/images/fl_y.gif";
                    }
                    else if ("龙泉港水闸,南竹港出海闸,金汇港南闸,中港水闸".indexOf(item.stnm) > -1) {
                        angle = -45;
                    }
                    // console.error("graphic流量",item.stnm,_align);
                    breakSymbol = new PictureMarkerSymbol(imgUrl, 13, 65);
                    breakSymbol.angle = angle;

                    if (breakSymbol == "") continue;
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    } else {
                        var point = new Point(arr[i].lgtd, arr[i].lttd, new SpatialReference({
                            wkid: 4326
                        }));
                        var textStr = item.stnm + "@水量：" + item.sl + "万方@流量：" + q + "m³/s";
                        if (switchChecked) {
                            var label = new MapTextPagehomeSWZZ(map, point, item, textStr, globallevel, _align, cls, 12);
                            labels.push(label);
                        }
                        var graphic = new Graphic(point, breakSymbol, item, null);
                        BJLLLayerGraphicLayer.add(graphic);
                        // console.error("graphic流量",graphic);
                    }
                }
            }

        });
    }, 100)
}
//改变黄浦江和苏州河的颜色
function chageHpjSzhBG(riverType) {
    require([
        "esri/Color",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/SimpleLineSymbol",
    ], function (Color, SimpleFillSymbol, SimpleLineSymbol) {
        var bjLayer = map.getLayer("bj");
        try {
            var bjLayergraphics = bjLayer.graphics;
            bjLayergraphics.map(u => {
                var attributes = u.attributes;
                if (attributes != undefined) {
                    var ENNM = attributes.OBJNAME;
                    if (SetNull(ENNM) != "") {
                        if (ENNM == "黄浦江" || ENNM == "吴淞江-苏州河") {
                            var riverColor = [7, 152, 201, 0.3];
                            if (riverType) {
                                riverColor = [98, 198, 222, 1];
                            }
                            // console.error('PointMark.map',u); 
                            var lineSymbol = new SimpleFillSymbol(
                                SimpleFillSymbol.STYLE_SOLID,
                                new SimpleLineSymbol(
                                    SimpleLineSymbol.STYLE_SOLID,
                                    new Color(riverColor), //rgb155, 153, 153
                                    1
                                ),
                                new Color(riverColor) //rgba
                            );
                            u.setSymbol(lineSymbol);
                        }
                    }
                }
            });

        } catch (error) { }
    });
}
//隐藏分区边界，重新画边界
function showhideShanghaiArea(riverType) {
    require([
        "esri/Color",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/SimpleLineSymbol",
    ], function (Color, SimpleFillSymbol, SimpleLineSymbol) {
        var bjLayer = map.getLayer("bj");
        try {
            var bjLayergraphics = bjLayer.graphics;
            bjLayergraphics.map(u => {
                if (u.id != undefined) {
                    if (u.id.indexOf("shanghaiarea") > -1) {
                        if (riverType) {
                            u.hide();
                        }
                        else {
                            u.show();
                        }
                    }

                }
            });

        } catch (error) { }
    });
}
//外边界：水资源
function addSHPolygonSZY() {
    var layerId = "addSHPolygonSZY";
    var layer = CreateLayer(layerId); //创建图层
    if (SetNull(layer) != "") {
        layer.clear(); //删除图层
    }
    require([
        "esri/geometry/Polyline",
        "esri/graphic",
        "esri/Color",
        "esri/symbols/SimpleLineSymbol", "esri/geometry/Polygon",
        "esri/symbols/SimpleFillSymbol",
    ], function (Polyline, Graphic, Color, SimpleLineSymbol, Polygon, SimpleFillSymbol) {
        var features = SHBJ.features;
        if (features.length > 0) {
            var polyline1 = [], polyline2 = [], polyline3 = [], polyline4 = [];
            for (var num = 0; num < features.length; num++) {
                var paths = features[num].geometry.coordinates;
                var _name = features[num].properties["区县名称"];
                if (_name == "金山区") {
                    for (var i = 0; i < paths.length; i++) {
                        var points = paths[i];
                        if (i < 1400) {
                            polyline1.push(points);
                        }
                        else if (i >= 1400 && i <= 3400) {
                            polyline4.push(points);
                        }
                        else if (i >= 3400 && i <= 6800) {
                            polyline2.push(points);
                        } else if (i >= 6800 && i < paths.length) {
                            polyline3.push(points);
                        }
                    }
                }
            }
            var line = new Polyline({
                "paths": [polyline1],
                "spatialReference": { "wkid": 4326 }
            });
            var lineSymbol = new SimpleLineSymbol(
                SimpleLineSymbol.STYLE_SOLID,
                new Color([171, 233, 13]),
                3);
            var polyline = new Graphic(line, lineSymbol);
            layer.add(polyline);


            line = new Polyline({
                "paths": [polyline2],
                "spatialReference": { "wkid": 4326 }
            });
            lineSymbol = new SimpleLineSymbol(
                SimpleLineSymbol.STYLE_SOLID,
                new Color([255, 217, 96]),
                3);
            polyline = new Graphic(line, lineSymbol);
            layer.add(polyline);

            line = new Polyline({
                "paths": [polyline3],
                "spatialReference": { "wkid": 4326 }
            });
            lineSymbol = new SimpleLineSymbol(
                SimpleLineSymbol.STYLE_SOLID,
                new Color([38, 159, 219]),
                3);
            polyline = new Graphic(line, lineSymbol);
            layer.add(polyline);


            line = new Polyline({
                "paths": [polyline4],
                "spatialReference": { "wkid": 4326 }
            });
            lineSymbol = new SimpleLineSymbol(
                SimpleLineSymbol.STYLE_SOLID,
                new Color([1, 242, 165]),
                3);
            polyline = new Graphic(line, lineSymbol);
            layer.add(polyline);
        }
    });
}
function addSTLLSWMark(strJson, switchChecked) {
    var arr = strJson;
    var layerId = "addSTLLSWMark";
    var STLLSWLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(STLLSWLayerGraphicLayer) != "") {
        STLLSWLayerGraphicLayer.clear(); //删除图层
        try {
            STLLSWLayerGraphicLayer.off("click", onaddLLMark)
        } catch (error) {

        }
        STLLSWLayerGraphicLayer.on("click", onaddLLMark);
        setLayerToolTip(STLLSWLayerGraphicLayer, "stnm", "q,sl", "流量@m³/s,水量@万方");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/map", "esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehomeSWZZ",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow", "esri/symbols/SimpleMarkerSymbol", "esri/Color",
            "esri/layers/GraphicsLayer", "esri/SpatialReference", "esri/geometry/webMercatorUtils", "dojo/domReady!"
        ], function (Map, Point, Graphic, MapTextPagehomeSWZZ, PictureMarkerSymbol, InfoTemplate, InfoWindow, SimpleMarkerSymbol, Color,
            GraphicsLayer, SpatialReference, webMercatorUtils) {
            $(".amap-ui-district-cluster-marker").remove();
            // destroy();
            if (arr.length > 0) {
                var breakSymbol;
                for (var i = 0; i < arr.length; i++) {
                    var item = arr[i];
                    var angle = 0;
                    var _align = "bottom";

                    var cls = "level_ll";
                    var q = SetNull(item["q"]) != "" ? Number(item["q"]).toFixed(1) : "—";
                    var imgUrl = "/images/shuiwenunit.png";
                    breakSymbol = new PictureMarkerSymbol(imgUrl, 33, 32);

                    if (breakSymbol == "") continue;
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    } else {
                        var point = new Point(arr[i].lgtd, arr[i].lttd, new SpatialReference({
                            wkid: 4326
                        }));
                        var textStr = item.stnm;
                        if (q != "—") {
                            textStr += "@日净泄流量：" + q + "m³/s";
                        }
                        // if( SetNull(item["llz"]) != ""){
                        //     textStr+="@氯离子："+  item["llz"]+"mg/L";
                        // }
                        if (SetNull(item["minq"]) != "") {
                            textStr += "@本月最小流量：" + item["minq"] + "m³/s";
                        }
                        if (SetNull(item["stq"]) != "") {
                            textStr += "@生态流量指标：" + item["stq"] + "m³/s";
                        }

                        if (SetNull(item["upz"]) != "") {
                            textStr += "@日均水位：" + item["upz"] + "m";
                        }
                        if (SetNull(item.minupz) != "") {
                            textStr += "@本月最低水位：" + item["minupz"] + "m";
                        }
                        if (SetNull(item.stupz) != "") {
                            textStr += "@最低生态水位：" + item["stupz"] + "m";
                        }
                        // if(SetNull(item.days) != ""){
                        //     textStr+= "@未达标天数："+  item["days"]+"天";
                        // }
                        if (item.stnm == "千灯浦桥") {
                            _align = "top";
                        }
                        if (item.stnm == "淀浦河西闸（闸外）") {
                            _align = "right";
                        }
                        if (switchChecked) {
                            var label = new MapTextPagehomeSWZZ(map, point, item, textStr, globallevel, _align, cls, 12);
                            labels.push(label);
                        }
                        var graphic = new Graphic(point, breakSymbol, item, null);
                        STLLSWLayerGraphicLayer.add(graphic);
                        // console.error("graphic流量",graphic);
                    }
                }
            }

        });
    }, 100)
}
//地表水行政分区
function addSHAreaPolygonSZY(strJson) {
    var layerId = "addSHAreaPolygonSZY";
    var layer = CreateLayer(layerId); //创建图层
    if (SetNull(layer) != "") {
        layer.clear(); //删除图层
    }
    require(["esri/geometry/Point",
        "esri/graphic",
        "myJs/MapText",
        "esri/symbols/PictureMarkerSymbol",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/SimpleLineSymbol",
        "esri/Color", "esri/symbols/TextSymbol", "esri/symbols/Font",
        "dojo/_base/lang",
        "esri/geometry/Polygon",
        "dojo/domReady!"
    ], function (Point, Graphic, MapText, PictureMarkerSymbol, SimpleFillSymbol, SimpleLineSymbol, Color
        , TextSymbol, Font, lang, Polygon) {
        var features = SHBJArea.features;
        features.forEach(function (feature) {
            var allrings = feature.geometry.coordinates;
            var properties = feature.properties;
            var mc = properties["名称"];
            var areaname = mc;
            var colorStr = [6, 110, 140];
            if (colorStr != null && colorStr != "" && colorStr != undefined) {
                var fillColorStr = [0, 0, 0, 0];

                allrings.forEach(function (rings) {
                    var area = new Polygon(rings);
                    var symbol, g3;
                    // var symbol = new SimpleFillSymbol(
                    //     SimpleFillSymbol.STYLE_SOLID,
                    //     new SimpleLineSymbol(
                    //         SimpleLineSymbol.STYLE_SOLID,
                    //         new Color(colorStr),//rgb  边框色
                    //         10
                    //     ),
                    //     new Color(fillColorStr)//rgba  中间填充色
                    // );
                    // var g3 = new Graphic(area, symbol);
                    // layer.add(g3);

                    colorStr = [1, 242, 165];
                    symbol = new SimpleFillSymbol(
                        SimpleFillSymbol.STYLE_SOLID,
                        new SimpleLineSymbol(
                            SimpleLineSymbol.STYLE_SOLID,
                            new Color(colorStr),//rgb  边框色
                            2
                        ),
                        new Color(fillColorStr)//rgba  中间填充色
                    );
                    g3 = new Graphic(area, symbol);
                    layer.add(g3);

                    // colorStr=[2, 216, 224];
                    // symbol = new SimpleFillSymbol(
                    //     SimpleFillSymbol.STYLE_SOLID,
                    //     new SimpleLineSymbol(
                    //         SimpleLineSymbol.STYLE_SOLID,
                    //         new Color(colorStr),//rgb  边框色
                    //         4
                    //     ),
                    //     new Color(fillColorStr)//rgba  中间填充色
                    // );
                    // g3 = new Graphic(area, symbol);
                    // layer.add(g3);

                    // colorStr=[147, 5, 182, 0.85];
                    //  symbol = new SimpleFillSymbol(
                    //     SimpleFillSymbol.STYLE_SOLID,
                    //     new SimpleLineSymbol(
                    //         SimpleLineSymbol.STYLE_SOLID,
                    //         new Color(colorStr),//rgb  边框色
                    //         2
                    //     ),
                    //     new Color(fillColorStr)//rgba  中间填充色
                    // );
                    // g3 = new Graphic(area, symbol);
                    // layer.add(g3);

                }, this);
            }
            if (properties.centroid != undefined) {
                var point = new Point({ "x": properties.centroid[0], "y": properties.centroid[1], "spatialReference": { "wkid": 4326 } });
                var font = new Font("16px", Font.STYLE_NORMAL, Font.VARIANT_NORMAL, "bold");
                var textSymbol = new TextSymbol(
                    areaname,
                    font,
                    new Color([0, 253, 255])
                ).setOffset(0, 10)
                    .setHaloColor(new Color([0, 0, 0, 0.8])).
                    setHaloSize(0.5);

                var labelPointGraphic = new Graphic(point, textSymbol);
                layer.add(labelPointGraphic);

                var strJsonTemp = strJson.filter(function (e) {
                    return e.name == areaname;
                });
                if (strJsonTemp.length > 0) {
                    textSymbol = new TextSymbol(
                        strJsonTemp[0].value + "万方",
                        font,
                        new Color([0, 253, 255])
                    ).setOffset(0, -10)
                        .setHaloColor(new Color([0, 0, 0, 0.8])).
                        setHaloSize(0.5);;
                    labelPointGraphic = new Graphic(point, textSymbol);
                    layer.add(labelPointGraphic);
                }
            }
            else {
                console.error("缺少中心点经纬度的区域", areaname);
            }
        }, this);
    });
}
function addXunjianPointMark(strJson, switchChecked) {
    var arr = strJson;
    var layerId = "addBJLLMark";
    var BJLLLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(BJLLLayerGraphicLayer) != "") {
        BJLLLayerGraphicLayer.clear(); //删除图层
        try {
            BJLLLayerGraphicLayer.off("click", onaddLLMark)
        } catch (error) {

        }
        BJLLLayerGraphicLayer.on("click", onaddLLMark);
        setLayerToolTip(BJLLLayerGraphicLayer, "stnm", "", "");
    }
    setTimeout(function () {
        if (SetNull(strJson) == "")
            return;
        require(["esri/map", "esri/geometry/Point",
            "esri/graphic",
            "myJs/MapTextPagehomeSWZZ",
            "esri/symbols/PictureMarkerSymbol",
            "esri/InfoTemplate",
            "esri/dijit/InfoWindow", "esri/symbols/SimpleMarkerSymbol", "esri/Color",
            "esri/layers/GraphicsLayer", "esri/SpatialReference", "esri/geometry/webMercatorUtils", "dojo/domReady!"
        ], function (Map, Point, Graphic, MapTextPagehomeSWZZ, PictureMarkerSymbol, InfoTemplate, InfoWindow, SimpleMarkerSymbol, Color,
            GraphicsLayer, SpatialReference, webMercatorUtils) {
            $(".amap-ui-district-cluster-marker").remove();
            // destroy();
            if (arr.length > 0) {
                var breakSymbol;
                for (var i = 0; i < arr.length; i++) {
                    var item = arr[i];
                    item.lgtd = item.longitude;
                    item.lttd = item.latitude;
                    item.stnm = item.name;
                    var angle = 0;
                    var _align = "bottom";

                    var cls = "level_ll";
                    var q = SetNull(item["q"]) != "" ? Number(item["q"]).toFixed(1) : "—";
                    var imgUrl = "/images/dataOnline.png";
                    var imgWidth = 16, imgheight = 16;
                    if (item.rtuType == "1") {
                        imgUrl = "/images/yj_0.gif";
                        imgWidth = 18, imgheight = 18;
                    }
                    breakSymbol = new PictureMarkerSymbol(imgUrl, imgWidth, imgheight);
                    if (breakSymbol == "") continue;
                    if (item.lgtd == undefined && item.lttd == undefined) {
                        continue;
                    } else {
                        var point = new Point(arr[i].lgtd, arr[i].lttd, new SpatialReference({
                            wkid: 4326
                        }));
                        var textStr = item.stnm;
                        if (switchChecked) {
                            var label = new MapTextPagehomeSWZZ(map, point, item, textStr, globallevel, _align, cls, 12);
                            labels.push(label);
                        }
                        var graphic = new Graphic(point, breakSymbol, item, null);
                        BJLLLayerGraphicLayer.add(graphic);
                        // console.error("graphic流量",graphic);
                    }
                }
            }

        });
    }, 100)
}
function onaddWQMark(evt) {
    var item = evt.graphic.attributes;
    if (SetNull(item) != "") {
        let ChildVue = defineAsyncComponent(() =>
            import("@/components/danzhan/wq/DanZhanWQSel.vue")
          );
          var wqid = item.wqid;
          var stnm = item.wqname;
          var stcd = item.stcd;
          const props = {};
          props["stcd"] = stcd;
          props["wqid"] = wqid;
          props["stnm"] = stnm;
          props["tableData"] = item.tableData;
          props["items"] = item;
          Dialog.open({ title: stnm, widh: 1700, heig: 800 }, h(ChildVue, props)).then(() => { console.log('弹窗关闭了') })
    }
    evt.preventDefault ? evt.preventDefault() : evt.returnValue = false;
}
//圩区
function addWQMark(strJson, switchChecked) {
    $.data(myData, "resultDataWQ",strJson);
    var layerId="addWQMark";
    var wqLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(wqLayerGraphicLayer) != "") {
        wqLayerGraphicLayer.clear(); //删除图层
        wqLayerGraphicLayer.on("click", onaddWQMark);
        // setLayerToolTip(wqLayerGraphicLayer, "stnm", "upz,wrz,tm", "水位,警戒,时间");
    }    
    setTimeout(function () {
        var weiquData = weiquURL.features;
        for (let num = 0; num < weiquData.length; num++) {
            const itemList = weiquData[num];
            var strWhere = {};
            strWhere["properties"] = itemList.properties
            strWhere["path"] = itemList.geometry.coordinates[0];
            addAREALine(strWhere,wqLayerGraphicLayer);
        }
    }, 100);
}
function addAREALine(strJson, layer) {
    var path = strJson["path"];
    require(["esri/geometry/Polyline",
        "esri/geometry/Point",
        "esri/graphic",
        "esri/Color",
        "esri/SpatialReference",
        "esri/symbols/SimpleLineSymbol",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/TextSymbol",
        "esri/geometry/Polygon", "esri/symbols/Font"
    ], function (Polyline, Point, Graphic, Color, SpatialReference, SimpleLineSymbol, SimpleFillSymbol, TextSymbol, Polygon, Font) {
        var taihujuXY = [path];
        if (taihujuXY[0].length > 0) {
            for (var num = 0; num < taihujuXY[0].length; num++) {
                if (taihujuXY[0][num].length > 3) {
                    for (var II = 0; II < taihujuXY[0][num].length; II++) {
                        taihujuXY[0][num][II][0] = Number(taihujuXY[0][num][II][0]) - 0.0009;// + 0.01034259795796 - 0.00446319580273 - 0.00083;
                        taihujuXY[0][num][II][1] = Number(taihujuXY[0][num][II][1]);// - 0.003148533251931 + 0.00089687886118;
                    }
                } else {
                    taihujuXY[0][num][0] = Number(taihujuXY[0][num][0]) - 0.0007;// + 0.01034259795796 - 0.00446319580273 - 0.00083;
                    taihujuXY[0][num][1] = Number(taihujuXY[0][num][1]);// - 0.003148533251931 + 0.00089687886118;
                }

            }
        }
		
		
        var line = new esri.geometry.Polyline({
            "paths": taihujuXY,
            "spatialReference": { "wkid": 4326 }
        });
        var color = [0, 176, 80, 0.4];
        var resultDataWQdata = $.data(myData, "resultDataWQ");
        var itemList = strJson["properties"];
        var stnm = itemList["圩区名"]
        var wqid = itemList.OBJECTID
        var v = resultDataWQdata.filter(function (res) {
            return res.wqid == wqid;
        })
		// if(stnm == "张西联圩"){
		// 	console.log("taihujuXY: " + JSON.stringify(taihujuXY));
		// }
        var capacity = -1;
        var FontCOLOR = "#000000";
        var flag = true;
        if(v.length==0){
            return;
        }
        var valWQWrz = 0;//控制水位
        if (SetNull(v[0]["maxupz"]) != "" && SetNull(v[0]["value"]) != "") {
            valWQWrz = v[0]["value"] - v[0]["maxupz"];
        }
        if (valWQWrz > 0) {//控制水位
            color = [ 255,192,0, 0.4];//橙色            
        }
        if(stnm=="北干山圩"||stnm=="跃进圩"||stnm=="新镇圩"||stnm=="中心港圩"){            
            color = [ 255,192,0, 0.4];//橙色    
        }
        // if (v.length > 0) {
        //     var wqgrz = v[0].wqgrz != undefined ? Number(v[0].wqgrz).toFixed(2) : "";
        //     var avgupz = v[0].avgupz != undefined ? Number(v[0].avgupz).toFixed(2) : "";
        //     if (wqgrz != "" && avgupz != "") {
        //         if (Number(wqgrz) <= Number(avgupz)) {
        //             var cha = Number(v[0]["upz"]) - Number(v[0]["upz"]);
        //             if (cha >= 0.20 && cha <= 0.40) {
        //                 color = [252, 106, 7, 0.7];//橙色
        //                 FontCOLOR = "#000000";
        //                 //flag = true;
        //             } else if (cha < 0.2) {
        //                 color = [218, 80, 83, 0.7];//红色
        //                 FontCOLOR = "#FFFFFF";
        //             }
        //             else {
        //                 FontCOLOR = "#000000";
        //             }
        //         }
        //     }
        // }
        // console.error("v圩区名称",v);
        var item = v[0];
        item["stnm"] = stnm
        item["stcd"] = wqid
        item["capacity"] = capacity > -1 ? capacity : "—";
        item["wqarea"] = item["wqarea"] > 0 ? Number(item["wqarea"] / 666.7).toFixed(0) : 0;
        item["wqcount"] = item["wqcount"] > 0 ? Number(item["wqcount"] / 666.7).toFixed(0) : 0;
        item["avgupz"] = undefined != item["avgupz"] ? Number(item["avgupz"]).toFixed(2) : "—";
        item["wqgrz"] = undefined != item["wqgrz"] ? Number(item["wqgrz"]).toFixed(2) : "—";
        item["upz"]=undefined != item["upz"] ? Number(item["upz"]).toFixed(2) : "—";

        var lineSymbol1 = new SimpleLineSymbol(
            SimpleLineSymbol.STYLE_SOLID,
            new Color([0,255,255]),
            1);
        var lineSymbol = new SimpleFillSymbol("solid", lineSymbol1, new dojo.Color(color));

        var polyline = new esri.Graphic(line, lineSymbol, item, null);
        polyline.attributes = item;
        layer.add(polyline);

        if (flag) {
            var stHDName = stnm;// + "\n"+"(" + capacity + ")";
            if (map.getLevel() <= 10) {
                stHDName = "";
            }
            if (SetNull(item["upz"]) != "") {
                stHDName += "\n" + item["upz"];
            }
            var textSymbol = new TextSymbol(stHDName).
                setColor(new dojo.Color([255, 255, 255])).
                setFont(new esri.symbol.Font("14px").setWeight(esri.symbol.Font.VARIANT_NORMAL)).
                setOffset(10, 0);
            // console.error(itemList,itemList.lgtd,itemList.lttd);
            var point = new Point({
                "x": itemList['x中心点'],
                "y": itemList['y中心站'],
                "spatialReference": {
                    "wkid": 4326
                }
            });
            var labelPointGraphic = new Graphic(point, textSymbol, item, null);
            layer.add(labelPointGraphic);

            // console.error(flag,"stHDName",stHDName,item.lgtd,item.lttd,FontCOLOR,labelPointGraphic);
        }

        var polygonSymbol = new esri.symbol.SimpleFillSymbol("solid",
            new esri.symbol.SimpleLineSymbol("solid", new dojo.Color(color), 0.5),
            new dojo.Color(color));
        //绘制一个多边形
        var polygon = new Polygon(new SpatialReference({
            wkid: 4326,
            "paths": taihujuXY
        }));
        // polygon.addRing(taihujuXY);
        var graphicQ = new Graphic(polygon, polygonSymbol);
        graphicQ.attributes = itemList;
        layer.add(graphicQ);

    });
}

//蓄水量
function addXSLMark(strJson, switchChecked) {
    var layerId="addXSLMark";
    var xslLayerGraphicLayer = CreateLayer(layerId); //创建图层
    if (SetNull(xslLayerGraphicLayer) != "") {
        xslLayerGraphicLayer.clear(); //删除图层
        // wqLayerGraphicLayer.on("click", onaddWQMark);
    }  
    require(["esri/geometry/Polyline",
        "esri/geometry/Point",
        "esri/graphic",
        "esri/Color",
        "esri/SpatialReference",
        "esri/symbols/SimpleLineSymbol",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/TextSymbol",
        "esri/geometry/Polygon", "esri/symbols/Font",
        "myJs/MapText",
    ], function (Polyline, Point, Graphic, Color, SpatialReference, SimpleLineSymbol, SimpleFillSymbol, TextSymbol, Polygon, Font,MapText) {
        for(var num=0;num<strJson.length;num++){
            var properties=strJson[num];
            if (properties.lgtd != undefined) {

                var point = new Point({ "x": properties.lgtd, "y": properties.lttd-0.012, "spatialReference": { "wkid": 4326 } });
                
                var textStr1= '<div class="region-label" style="top: 15%; left: 45%;background:url(/images/cockpit__bottommenu4.png) no-repeat;color:white;background-size:100% 100%;width:140px;height:140px;text-align:center;padding: 25px 10px;">';
                textStr1+='<div class="region-title">'+properties.MC+'</div>';
                textStr1+='<div class="data-row">当前水位：<span class="data-value">'+properties.z+'</span></div>';
                textStr1+='<div class="data-row">当前蓄量：<span class="data-value">'+properties.sl+'</span></div>';
                textStr1+='<div class="data-row">蓄量余量：<span class="data-value">'+properties.ssl+'</span></div>';
                // textStr1+='<div class="data-row">纳雨能力：<span class="data-value">'+properties.drp+'</span></div>';
                textStr1+='</div>';
                var _align="bottom";
                if(properties.MC=="嘉宝北片"){
                    _align="top";
                }
                if(properties.MC=="蕴南片"){
                    _align="right";
                }
                if(properties.MC=="青松片"||properties.MC=="淀北片"){
                    _align="left";
                }
                var cls="";
                var label = new MapText(map, point, properties, textStr1, globallevel, _align, cls, 12);
                labels.push(label);

                // console.error('textStr1',textStr1);

                // properties.lttd=properties.lttd + 0.003;
                // var areaname="当前水位："+properties.z;
                // var point = new Point({ "x": properties.lgtd, "y": properties.lttd-0.012, "spatialReference": { "wkid": 4326 } });
                // var font = new Font("15px", Font.STYLE_NORMAL, Font.VARIANT_NORMAL, "bold");
                // var textSymbol = new TextSymbol(
                // areaname,
                // font,
                // new Color([255, 255, 255])
                // );
                // var labelPointGraphic = new Graphic(point, textSymbol);
                // xslLayerGraphicLayer.add(labelPointGraphic);

                // areaname="当前蓄量："+properties.sl;
                // point = new Point({ "x": properties.lgtd, "y": properties.lttd-0.024, "spatialReference": { "wkid": 4326 } });
                // textSymbol = new TextSymbol(
                //     areaname,
                //     font,
                //     new Color([255, 255, 255])
                //     );
                // labelPointGraphic = new Graphic(point, textSymbol);
                // xslLayerGraphicLayer.add(labelPointGraphic);

                // areaname="蓄量余量："+properties.ssl;
                // point = new Point({ "x": properties.lgtd, "y": properties.lttd-0.036, "spatialReference": { "wkid": 4326 } });
                // textSymbol = new TextSymbol(
                //     areaname,
                //     font,
                //     new Color([255, 255, 255])
                //     );
                // labelPointGraphic = new Graphic(point, textSymbol);
                // xslLayerGraphicLayer.add(labelPointGraphic);

                // areaname="纳雨能力："+properties.drp;
                // point = new Point({ "x": properties.lgtd, "y": properties.lttd-0.048, "spatialReference": { "wkid": 4326 } });
                // textSymbol = new TextSymbol(
                //     areaname,
                //     font,
                //     new Color([255, 255, 255])
                //     );
                // labelPointGraphic = new Graphic(point, textSymbol);
                // xslLayerGraphicLayer.add(labelPointGraphic);
            }
            else {
                console.error("缺少中心点经纬度的区域", areaname);
            }
        }        
    });
}

//蓄水量-新版（科技感卡片+水滴定位点，全内联样式）
var xslAreaNames = []; // 记录所有片区MC名，用于重置
var xslDropClickHandler = null; // 水滴点击回调（shuzidatingCXL 传入）
var xslDropBound = false;       // 是否已绑定水滴点击委托
function bindXslDropClick() {
    if (xslDropBound) return;
    xslDropBound = true;
    document.addEventListener('click', function (e) {
        var el = e.target && e.target.closest ? e.target.closest('.xsl-drop') : null;
        if (el && xslDropClickHandler) {
            xslDropClickHandler(el.getAttribute('data-mc'));
        }
    });
}
function highlightXSLabel(mc) {
    // 重置所有卡片为默认样式
    xslAreaNames.forEach(function (name) {
        var card = document.getElementById('xsl-card-' + name);
        if (card) {
            card.style.borderColor = 'rgba(0,180,210,0.35)';
            card.style.boxShadow = '0 0 20px rgba(0,160,180,0.12), inset 0 1px 0 rgba(255,255,255,0.03)';
        }
    });
    // 高亮选中卡片
    if (mc) {
        var card = document.getElementById('xsl-card-' + mc);
        if (card) {
            card.style.borderColor = '#00e5ff';
            card.style.boxShadow = '0 0 26px rgba(0,229,255,0.4), 0 0 10px rgba(0,229,255,0.25), inset 0 1px 0 rgba(255,255,255,0.05)';
        }
    }
}

function addXSLMarkNew(strJson, switchChecked, onDropClick) {
    if (onDropClick) xslDropClickHandler = onDropClick;
    bindXslDropClick();
    var layerId = "addXSLMarkNew";
    var xslLayerGraphicLayer = CreateLayer(layerId);
    if (SetNull(xslLayerGraphicLayer) != "") {
        xslLayerGraphicLayer.clear();
    }
    // 清除上一次的蓄量标注（MapText DOM 标签），避免切换模型/实测时重复叠加
    document.querySelectorAll('.MapText.xsl-marker-container').forEach(function (el) {
        el.remove();
    });
    xslAreaNames.length = 0;
    require(["esri/geometry/Point",
        "esri/graphic",
        "myJs/MapText",
    ], function (Point, Graphic, MapText) {
        for (var num = 0; num < strJson.length; num++) {
            var properties = strJson[num];
            if (properties.lgtd != undefined) {
                var point = new Point({
                    "x": properties.lgtd,
                    "y": properties.lttd,
                    "spatialReference": { "wkid": 4326 }
                });

                var _align = "bottom";
                if (properties.MC == "嘉宝北片"|| properties.MC == "淀北片"||properties.MC == "太北片" ) { _align = "top"; }
                if (properties.MC == "蕰南片"||properties.MC == "淀南片"||properties.MC == "浦南东片") { _align = "right"; }
                // if () { _align = "left"; }

                var isV = (_align == "top" || _align == "bottom");
                var uid = "xslg" + num;

                // flex-direction: top→column(锚点在下), bottom→column-reverse(锚点在上)
                //                  left→row(锚点在右),  right→row-reverse(锚点在左)
                var flexDir = "column";
                if (_align == "bottom") { flexDir = "column-reverse"; }
                else if (_align == "left") { flexDir = "row"; }
                else if (_align == "right") { flexDir = "row-reverse"; }

                // ---- 构建 HTML (全内联样式，不依赖外部CSS) ----
                var h = '';

                // 外层容器
                h += '<div style="display:flex;align-items:center;color:#fff;';
                h += 'flex-direction:' + flexDir + ';" data-align="' + _align + '">';

                var cardId = 'xsl-card-' + (properties.MC || num);

                // ===== 信息卡片 =====
                h += '<div id="' + cardId + '" style="';
                h += 'background:linear-gradient(180deg,rgba(5,25,45,0.94),rgba(2,12,25,0.97));';
                h += 'border:1px solid rgba(0,180,210,0.35);border-radius:6px;';
                h += 'padding:5px 9px;min-width:122px;position:relative;z-index:1;';
                h += 'box-shadow:0 0 20px rgba(0,160,180,0.12),inset 0 1px 0 rgba(255,255,255,0.03);';
                h += 'font-family:Microsoft YaHei,sans-serif;font-size:12px;line-height:1.45;';
                h += '">';

                // 标题栏
                h += '<div style="display:flex;align-items:center;gap:5px;margin-bottom:4px;';
                h += 'padding-bottom:4px;border-bottom:1px solid rgba(0,200,220,0.2);">';
                h += '<svg viewBox="0 0 24 24" style="width:13px;height:13px;flex-shrink:0;" fill="#14a3a8">';
                h += '<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>';
                h += '</svg>';
                h += '<span style="font-size:13px;font-weight:600;color:#b2ebf2;">' + properties.MC + '</span>';
                h += '<span style="margin-left:auto;font-size:12px;color:#4fc3f7;">水位：' + (properties.z || "—") + '<small style="font-size:10px;color:#546e7a;"> m</small></span>';
                h += '</div>';

                var dotCyan = '<svg style="width:8px;height:8px;vertical-align:middle;margin-right:3px;" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="#4fc3f7"/></svg>';
                var dotGreen = '<svg style="width:8px;height:8px;vertical-align:middle;margin-right:3px;" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="#69f0ae"/></svg>';
                var dotOrange = '<svg style="width:8px;height:8px;vertical-align:middle;margin-right:3px;" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="#ffb74d"/></svg>';

                // 数据行：蓄量
                h += '<div style="display:flex;align-items:center;">';
                h += '<span style="color:#78909c;width:62px;flex-shrink:0;">' + dotCyan + '蓄量</span>';
                h += '<span style="color:#4fc3f7;font-weight:600;flex:1;text-align:right;">' + (properties.sl || "—") + ' <small style="font-size:11px;color:#546e7a;font-weight:400;">百万m³</small></span>';
                h += '</div>';

                // 数据行：余量（高亮）
                h += '<div style="display:flex;align-items:center;';
                h += 'padding:2px 6px;margin:1px -6px 0;';
                h += 'background:rgba(105,240,174,0.08);border-radius:3px;">';
                h += '<span style="color:#78909c;width:62px;flex-shrink:0;">' + dotGreen + '余量</span>';
                h += '<span style="color:#69f0ae;font-weight:600;flex:1;text-align:right;">' + (properties.ssl || "—") + ' <small style="font-size:11px;color:#546e7a;font-weight:400;">百万m³</small></span>';
                h += '</div>';

                // 数据行：动态蓄量
                h += '<div style="display:flex;align-items:center;">';
                h += '<span style="color:#78909c;width:62px;flex-shrink:0;">' + dotGreen + '动态余量</span>';
                h += '<span style="color:#69f0ae;font-weight:600;flex:1;text-align:right;">' + (properties.dtxsl || "—") + ' <small style="font-size:11px;color:#546e7a;font-weight:400;">百万m³</small></span>';
                h += '</div>';

                // 数据行：纳雨量（保证水位）
                h += '<div style="display:flex;align-items:center;">';
                h += '<span style="color:#78909c;width:62px;flex-shrink:0;">' + dotOrange + '纳雨量</span>';
                h += '<span style="color:#ffb74d;font-weight:600;flex:1;text-align:right;">' + (properties.drp != null ? properties.drp : "—") + ' <small style="font-size:11px;color:#546e7a;font-weight:400;">mm</small></span>';
                h += '</div>';

                h += '</div>'; // 卡片结束

                // ===== 连接线 =====
                if (isV) {
                    h += '<div style="flex-shrink:0;width:0;height:8px;';
                    h += 'border-left:1px dashed rgba(0,200,220,0.35);"></div>';
                } else {
                    h += '<div style="flex-shrink:0;width:12px;height:0;';
                    h += 'border-top:1px dashed rgba(0,200,220,0.35);"></div>';
                }

                // ===== 水滴定位锚点 =====
                h += '<div class="xsl-drop" data-mc="' + properties.MC + '" style="flex-shrink:0;line-height:0;pointer-events:auto;cursor:pointer;';
                h += 'filter:drop-shadow(0 0 6px rgba(105,240,174,0.5));">';
                h += '<svg viewBox="0 0 24 32" style="width:16px;height:20px;display:block;">';
                h += '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="0" y2="1">';
                h += '<stop offset="0%" stop-color="#69f0ae"/>';
                h += '<stop offset="100%" stop-color="#1b5e20"/>';
                h += '</linearGradient></defs>';
                h += '<path d="M12 0C12 0 0 12 0 20c0 6.6 5.4 12 12 12s12-5.4 12-12C24 12 12 0 12 0z" fill="url(#' + uid + ')"/>';
                h += '</svg></div>';

                h += '</div>'; // 外层容器结束

                var cls = "xsl-marker-container";
                var label = new MapText(map, point, properties, h, globallevel, _align, cls, 12);
                labels.push(label);
                // 记录片区名，供高亮切换
                if (properties.MC) {
                    xslAreaNames.push(properties.MC);
                }
            } else {
                console.error("缺少中心点经纬度的区域", properties.MC);
            }
        }
    });
}


// 河网库容浮卡：一行指标（标签白、数值亮绿、绿色圆点，与设计图一致）
function hnwkRow(color, label, value, unit) {
    var v = (value == null || value === '' || value === '—') ? '—' : value;
    var h = '';
    h += '<div style="display:flex;align-items:center;">';
    h += '<span style="color:#dbe9f0;width:96px;flex-shrink:0;white-space:nowrap;">';
    h += '<svg style="width:9px;height:9px;vertical-align:middle;margin-right:5px;" viewBox="0 0 8 8"><circle cx="4" cy="4" r="4" fill="#66ee9e"/></svg>' + label + '</span>';
    h += '<span style="color:#66ee9e;font-weight:600;flex:1;text-align:right;">' + v;
    if (unit) { h += ' <small style="font-size:12px;color:#7f97a8;font-weight:400;">' + unit + '</small>'; }
    h += '</span></div>';
    return h;
}

// 河网库容：水利片水位/库容浮卡（默认展示当前/预测最高水位、纳雨量，点击展开总库容/调蓄/可容纳库容）
function addHNWKMark(strJson) {
    var layerId = "addHNWKMark";
    var hnwkLayer = CreateLayer(layerId);
    if (SetNull(hnwkLayer) != "") {
        hnwkLayer.clear();
    }
    document.querySelectorAll('.MapText.hnwk-marker-container').forEach(function (el) {
        el.remove();
    });
    require(["esri/geometry/Point",
        "esri/graphic",
        "myJs/MapText",
    ], function (Point, Graphic, MapText) {
        for (var num = 0; num < strJson.length; num++) {
            var properties = strJson[num];
            if (properties.lgtd == undefined || properties.lttd == undefined) {
                console.error("河网库容：缺少中心点经纬度的区域", properties.MC);
                continue;
            }
            var point = new Point({
                "x": properties.lgtd,
                "y": properties.lttd,
                "spatialReference": { "wkid": 4326 }
            });

            // 八个方位分散摆放，避免中心城区多片浮卡重叠
            var PLACE = {
                "嘉宝北片": "top",
                "蕰南片": "top_right",
                "蕴南片": "top_right",
                "淀北片": "top_left",
                "青松片": "left",
                "太北片": "bottom_left",
                "太南片": "bottom",
                "淀南片": "bottom",
                "浦东片": "right",
                "浦南东片": "bottom_right"
            };
            var _align = properties.place || PLACE[properties.MC] || "bottom";

            var isH = (_align == "left" || _align == "right");
            var flexDir = "column";
            if (_align == "bottom" || _align == "bottom_left" || _align == "bottom_right") { flexDir = "column-reverse"; }
            else if (_align == "left") { flexDir = "row"; }
            else if (_align == "right") { flexDir = "row-reverse"; }

            var h = '';
            h += '<div style="display:flex;align-items:center;color:#fff;flex-direction:' + flexDir + ';" data-align="' + _align + '">';

            // ===== 卡片 =====
            h += '<div class="hnwk-card" onmouseenter="var ex=this.querySelector(\'.hnwk-extra\');if(ex){ex.style.display=\'block\';}" onmouseleave="var ex=this.querySelector(\'.hnwk-extra\');if(ex){ex.style.display=\'none\';}" style="';
            h += 'background:linear-gradient(180deg,rgba(5,25,45,0.94),rgba(2,12,25,0.97));';
            h += 'border:1px solid rgba(0,180,210,0.35);border-radius:6px;';
            h += 'padding:6px 10px;min-width:150px;position:relative;z-index:1;';
            h += 'box-shadow:0 0 20px rgba(0,160,180,0.12),inset 0 1px 0 rgba(255,255,255,0.03);';
            h += 'font-family:Microsoft YaHei,sans-serif;font-size:14px;line-height:1.5;pointer-events:auto;cursor:pointer;';
            h += '">';

            // 标题栏
            h += '<div style="display:flex;align-items:center;gap:5px;margin-bottom:4px;padding-bottom:4px;border-bottom:1px solid rgba(0,200,220,0.2);">';
            h += '<svg viewBox="0 0 24 24" style="width:16px;height:16px;flex-shrink:0;" fill="#14a3a8">';
            h += '<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>';
            h += '</svg>';
            h += '<span style="font-size:16px;font-weight:600;color:#ffffff;">' + properties.MC + '</span>';
            h += '</div>';

            // 基础三行
            h += hnwkRow('#4fc3f7', '当前水位', properties.sw, 'm');
            h += hnwkRow('#4fc3f7', '预测最高水位', properties.maxz, 'm');
            h += hnwkRow('#ffb74d', '纳雨量', (properties.nylS != null && properties.nylD != null) ? (properties.nylS + ' ~ ' + properties.nylD) : (properties.nylS || properties.nylD), 'mm');

            // 库容明细：默认隐藏，鼠标悬停卡片时显示
            h += '<div class="hnwk-extra" style="display:none;margin-top:3px;padding-top:3px;border-top:1px dashed rgba(0,200,220,0.2);">';
            h += hnwkRow('#69f0ae', '总库容', properties.zkr, '百万m³');
            h += hnwkRow('#69f0ae', '调蓄库容', properties.txkr, '百万m³');
            h += hnwkRow('#69f0ae', '可容纳库容', properties.knr, '百万m³');
            h += '</div>';

            h += '</div>'; // 卡片结束

            // 连接线
            if (isH) {
                h += '<div style="flex-shrink:0;width:12px;height:0;border-top:1px dashed rgba(0,200,220,0.35);"></div>';
            } else {
                h += '<div style="flex-shrink:0;width:0;height:8px;border-left:1px dashed rgba(0,200,220,0.35);"></div>';
            }

            // 水滴锚点
            var uid = "hnwkg" + num;
            h += '<div style="flex-shrink:0;line-height:0;pointer-events:none;filter:drop-shadow(0 0 6px rgba(105,240,174,0.5));">';
            h += '<svg viewBox="0 0 24 32" style="width:16px;height:20px;display:block;">';
            h += '<defs><linearGradient id="' + uid + '" x1="0" y1="0" x2="0" y2="1">';
            h += '<stop offset="0%" stop-color="#69f0ae"/><stop offset="100%" stop-color="#1b5e20"/>';
            h += '</linearGradient></defs>';
            h += '<path d="M12 0C12 0 0 12 0 20c0 6.6 5.4 12 12 12s12-5.4 12-12C24 12 12 0 12 0z" fill="url(#' + uid + ')"/>';
            h += '</svg></div>';

            h += '</div>';

            var cls = "hnwk-marker-container";
            var label = new MapText(map, point, properties, h, globallevel, _align, cls, 12);
            labels.push(label);
        }
    });
}


function riverPoint(evt){
    var graphic=evt.graphic;
    if(graphic!=undefined){
        var item=graphic.attributes;
        // console.error("riverPoint", evt, item);
        // if (SetNull(item) != "") {
        //     const ChildVue = defineAsyncComponent(() =>
        //         import("@/components/danzhan/sq/DanZHanSel.vue")
        //     );
        //     const props = {};
        //     props["stcd"] = item["hd_id"];
        //     props["dm"] = item["dm"];
        //     props["stime"] = item["stime"];
        //     props["stime"] = item["stime"];
        //     Dialog.open({ title: item["hd_name"], widh: 1500, heig: 700 }, h(ChildVue, props)).then(() => { console.log('弹窗关闭了') })
        // }
        // evt.preventDefault ? evt.preventDefault() : evt.returnValue = false;
        //     console.error('riverPoint',evt);
    }
}
//查询结果换颜色
function queryCompleteSWLL(results,features,type,stime,etime) {
    var LayerID = "ModerRiverLayer";
    var ModerRiverLayerGraphicLayer = CreateLayer(LayerID, 1); //创建图层
    if (ModerRiverLayerGraphicLayer != null) {
        ModerRiverLayerGraphicLayer.clear();
        ModerRiverLayerGraphicLayer.on("click", riverPoint);
    }
    var colors = ["#C1F1FF", "#82E2FF", "#2FCFFF", "#00B8EF", "#0098C6", "#9797FF", "#6363FF","#4444FF", "#2424FF", "#0000D0", "#0000D0", "#000087","#000049", "#EF0088", "#EF0004"];
    var colors2 = ["#C1F1FF", "#82E2FF", "#2FCFFF", "#00B8EF", "#0098C6", "#9797FF", "#6363FF","#4444FF", "#2424FF", "#0000D0", "#0000D0", "#000087","#000049", "#EF0088", "#EF0004"];;
    if(type=="流量"){
        colors = ["#C1F1FF", "#82E2FF", "#2FCFFF", "#00B8EF", "#0098C6", "#9797FF", "#6363FF", "#2424FF", "#0000D0", "#0000D0", "#000087", "#EF0088", "#EF0004"];
        colors2 = ["#C1F1FF", "#82E2FF", "#2FCFFF", "#00B8EF", "#0098C6", "#9797FF", "#6363FF", "#2424FF", "#0000D0", "#0000D0", "#000087", "#EF0088", "#EF0004"];        
    }
    require(["esri/geometry/Point",
        "esri/graphic",
        "myJs/MapText",
        "esri/symbols/PictureMarkerSymbol",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/SimpleLineSymbol",
        "esri/Color",
        "esri/InfoTemplate",
        "esri/dijit/InfoWindow",
        "esri/layers/GraphicsLayer",
        "esri/geometry/webMercatorUtils", "esri/symbols/TextSymbol",
        "dojo/_base/lang",
        "esri/geometry/Polygon",
        "dojo/domReady!"
    ], function (Point, Graphic, MapText, PictureMarkerSymbol, SimpleFillSymbol, SimpleLineSymbol, Color,
        InfoTemplate, InfoWindow, GraphicsLayer, webMercatorUtils, TextSymbol, lang, Polygon) {
            // console.error('features',features);
            features.forEach(function (feature) {                
                var allrings = feature.geometry.coordinates;                
                var polygon = new Polygon(allrings);
                var properties = feature.properties;
                var hd_id = properties.ID;                
                var dm = properties["起始断面序"];
                var hd_name=properties["名称"];
                if(results==undefined){
                    return;
                }
                var riverResult=results[hd_id];
                var sections=riverResult.sections;
                // console.error('河道'+hd_id+'结果riverResult',riverResult);
                if (sections.length > 0) {
                    sections[dm].dm=dm;
                    sections[dm].hd_id=hd_id;
                    sections[dm].hd_name=hd_name;
                    sections[dm].stime=stime;
                    sections[dm].etime=etime;
                    var dataValue=sections[dm].Z;
                    if(type=="流量"){
                        dataValue=sections[dm].Qin;
                    }
                    var color =getRiverSZColor(type,dataValue);
                    var colorStr = colors[color];
                    var fillColorStr = colors2[color];
                    var fs = new SimpleFillSymbol(SimpleFillSymbol.STYLE_SOLID,
                        new SimpleLineSymbol(SimpleLineSymbol.STYLE_SOLID,
                            new Color(colorStr), 2), new Color(fillColorStr)
                    );
                    var g3 = new Graphic(polygon, fs);
                    g3.attributes =sections[dm];
                    ModerRiverLayerGraphicLayer.add(g3);
                }
            }, this);
    });
}
function getRiverSZColor(str,sw){
    var valueStr1 = "0,2,2.2,2.4,2.6,2.8,3.0,3.2,3.4,3.6,3.8,4,100000";
    var valueStr9 = "0.0,5.0,10.0,20.0,30.0,40.0,60.0,80,100,150,200,300,100000";
    var strValue = "";
    switch (str)
    {
        case "水位": strValue = valueStr1; break;//0.3-4
        case "流量": strValue = valueStr9; break;//0-0.1
    }
    var strArr = strValue.split(',');
    var color = 0;
    var iscolor = true;
    for (var i = 0; i < strArr.length; i++)
     {
        var a1 =parseFloat(strArr[i]);
        if (sw <a1)
        {
            color = i;
            iscolor = false;
            break;
        }
    }
    if (iscolor)
    {
        color = 10;
    }
    return color;
}
function getAreaColor(zValue, type) {
    var color = "#ffffff";
    var colorTM = [255, 255, 255, 0];
    var colors = ["#A6F28E", "#007B00", "#3DBCF9", "#0000F9", "#FB3DFA", "#7B0000"];
    var colorsTM = [
        [166, 242, 142, 0.45],
        [0, 123, 0, 0.45],
        [61, 188, 249, 0.45],
        [0, 0, 249, 0.45],
        [251, 61, 250, 0.45],
        [123, 0, 0, 0.45]
    ];
    if (zValue > 0 && zValue <= 10) {
        color = colors[0];
        colorTM = colorsTM[0];
    }
    else if (zValue > 10 && zValue <= 25) {
        color = colors[1];
        colorTM = colorsTM[1];
    }
    else if (zValue > 25 && zValue <= 50) {
        color = colors[2];
        colorTM = colorsTM[2];
    }
    else if (zValue > 50 && zValue <= 100) {
        color = colors[3];
        colorTM = colorsTM[3];
    }
    else if (zValue > 100 && zValue <= 200) {
        color = colors[4];
        colorTM = colorsTM[4];
    }
    else if (zValue > 200) {
        color = colors[5];
        colorTM = colorsTM[5];
    }
    if (type == "fill") {
        return colorTM;
    } else {
        return color;
    }
}
function MapRainfallArea(result) {
    var LayerID = "MapRainfallAreaLayer";
    var countyLayer1 = CreateLayer(LayerID, 1); //创建图层
    if (countyLayer1 != null) {
        countyLayer1.clear();
        // countyLayer1.on("click", riverPoint);
    }
    require(["esri/geometry/Point",
        "esri/graphic",
        "myJs/MapText",
        "esri/symbols/PictureMarkerSymbol",
        "esri/symbols/SimpleFillSymbol",
        "esri/symbols/SimpleLineSymbol",
        "esri/Color",
        "esri/InfoTemplate",
        "esri/dijit/InfoWindow",
        "esri/layers/GraphicsLayer",
        "esri/geometry/webMercatorUtils", "esri/symbols/TextSymbol", "esri/symbols/Font",
        "dojo/_base/lang",
        "esri/geometry/Polygon",
        "dojo/domReady!"
    ], function (Point, Graphic, MapText, PictureMarkerSymbol, SimpleFillSymbol, SimpleLineSymbol, Color, InfoTemplate, InfoWindow,
        GraphicsLayer, webMercatorUtils, TextSymbol, Font, lang,Polygon) {
        var features = xingzhengArea.features;
        features.forEach(function (feature) {
                        var allrings = feature.geometry.coordinates;
                        var properties = feature.properties;
                        var mc = properties.name;
                        var areaname = mc;
                        var str = "区";
                        if (mc == "浦东新区") {
                            str = "新区";
                        }
                        var strCenter = "黄浦区,长宁区,静安区,普陀区,虹口区,杨浦区";//这几个区域用徐汇区代替
                        if (strCenter.indexOf(mc) > -1) {
                            mc = "徐汇区";
                        }
                        var arr = result.filter(function (item) {
                            return item.stnm + str == mc;
                        });
                        if (arr.length > 0) {
                            var cls = "  waterText";
                            var textStr = "";//arr[0].NAME + ":" +
                            textStr += parseFloat(arr[0].drp).toFixed(1) + "mm";
                            var point = new Point({
                                "x": properties.centroid[0],
                                "y": properties.centroid[1],
                                "spatialReference": {
                                    "wkid": 4326
                                }
                            });
                            //cls += " slText ";
                            var _align = "bottom";
                            if (textStr == "") {
                                textStr = "—";
                            }
                            if (strCenter.indexOf(areaname) == -1) {
                                var label = new MapText(map, point, arr[0], textStr, globallevel, _align, cls, 12);
                                labels.push(label);
                            }
                            var colorStr = getAreaColor(arr[0].drp, "");
                            if (colorStr != null && colorStr != "" && colorStr != undefined) {
                                 var fillColorStr = getAreaColor(arr[0].drp, "fill");

                                allrings.forEach(function (rings) {
                                    var area = new Polygon(rings);
                                    var symbol = new SimpleFillSymbol(
                                        SimpleFillSymbol.STYLE_SOLID,
                                        new SimpleLineSymbol(
                                            SimpleLineSymbol.STYLE_SOLID,
                                            new Color(colorStr),//rgb  边框色
                                            1
                                        ),
                                        new Color(fillColorStr)//rgba  中间填充色
                                    );
                                    var g3 = new Graphic(area, symbol);
                                    g3.attributes = arr[0];
                                    countyLayer1.add(g3);
                                }, this);
                            }

                            var point = new Point({ "x": properties.centroid[0], "y": properties.centroid[1], "spatialReference": { "wkid": 4326 } });
                            var font = new Font("14px", Font.STYLE_NORMAL, Font.VARIANT_NORMAL,
                                Font.WEIGHT_BOLDER);
                            var textSymbol = new TextSymbol(
                                areaname,
                                font,
                                new Color("white")
                            );
                            var labelPointGraphic = new Graphic(point, textSymbol);
                            countyLayer1.add(labelPointGraphic);
                        }
        }, this);
    });
}
//雨量等值面
function MapRainfall(result) {
    var LayerID = "DZMRainLayer";
    var DZMRainLayerGraphicLayer = CreateLayer(LayerID, 101); //创建图层
    if (DZMRainLayerGraphicLayer != null) {
        DZMRainLayerGraphicLayer.setVisibility(true);
        DZMRainLayerGraphicLayer.clear();
        DZMRainLayerGraphicLayer.setOpacity(0.6);
    }
    if (result == null)
        return;
    require(["esri/geometry/Point",
        "esri/graphic",
        "esri/symbols/SimpleLineSymbol",
        "esri/geometry/Polygon",
        "esri/symbols/SimpleFillSymbol",
        "esri/Color",
        "dojo/domReady!"
    ], function (Point, Graphic, SimpleLineSymbol, Polygon, SimpleFillSymbol, Color) {
        var strline = result;
        if (strline.length > 0) {
            for (var k = 0; k < strline.length; k++) {
                var myMapFill1 = strline[k].coordinates;
                var myPolygon = new Polygon(myMapFill1);
                var Filldzm;
                var FilldzmT = 1;//0.6;
                var drplevel = parseInt(strline[k].level);
                if (drplevel == 5) {
                    Filldzm = [166, 242, 142, FilldzmT];
                }
                if (drplevel == 10) {
                    Filldzm = [0, 123, 0, FilldzmT];
                }
                if (drplevel == 25) {
                    Filldzm = [61, 188, 249, FilldzmT];
                }
                if (drplevel == 50) {
                    Filldzm = [0, 0, 249, FilldzmT];
                }
                if (drplevel == 100) {
                    Filldzm = [250, 63, 249, FilldzmT];
                }
                if (drplevel == 250) {
                    Filldzm = [123, 1, 0, FilldzmT];
                }
                var lineSymbol = new SimpleFillSymbol(
                    SimpleFillSymbol.STYLE_SOLID,
                    new SimpleLineSymbol(
                        SimpleLineSymbol.STYLE_SOLID,
                        new Color(Filldzm), //rgb155, 153, 153
                        1
                    ),
                    new Color(Filldzm) //rgba
                );
                var gra = new Graphic(myPolygon, lineSymbol);
                //gra.attr("name","Polygon"+drplevel+","+strFill[2])
                gra.attr("name", "Polygon" + k);
                gra.attr('id', "Polygon" + k);
                var attributes = { id: k, drplevel: drplevel };
                gra.attributes = attributes;
                DZMRainLayerGraphicLayer.add(gra);
            }
        }
    });
}
function MapRainfallSing(myMapFill1,Filldzm) {
    var LayerID = "DZMRainLayer";
    var DZMRainLayerGraphicLayer =map.getLayer(LayerID);
    // console.error('DZMRainLayerGraphicLayer',DZMRainLayerGraphicLayer);
    if (DZMRainLayerGraphicLayer == null) {
        DZMRainLayerGraphicLayer = CreateLayer(LayerID, 101); //创建图层
        DZMRainLayerGraphicLayer.clear();
        DZMRainLayerGraphicLayer.setOpacity(0.6);
    }
    DZMRainLayerGraphicLayer.setVisibility(true);
    require(["esri/geometry/Point",
        "esri/graphic",
        "esri/symbols/SimpleLineSymbol",
        "esri/geometry/Polygon",
        "esri/symbols/SimpleFillSymbol",
        "esri/Color",
        "dojo/domReady!"
    ], function (Point, Graphic, SimpleLineSymbol, Polygon, SimpleFillSymbol, Color) {
                var myPolygon = new Polygon(myMapFill1);
                // var Filldzm;                
                var lineSymbol = new SimpleFillSymbol(
                    SimpleFillSymbol.STYLE_SOLID,
                    new SimpleLineSymbol(
                        SimpleLineSymbol.STYLE_SOLID,
                        new Color(Filldzm), //rgb155, 153, 153
                        1
                    ),
                    new Color(Filldzm) //rgba
                );
                var gra = new Graphic(myPolygon, lineSymbol);
                DZMRainLayerGraphicLayer.add(gra);
    });
}
// ============ 水利片/河道 绘制(TableRiver.vue 使用) ============
// 归一化 GeoJSON coordinates 为 ArcGIS Polygon rings 结构
// 水利片区(MultiPolygon 扁平化): coordinates = [[lng,lat], ...] 单环
// 一级河流(Polygon): coordinates = [[[lng,lat],...], ...] 多环
function normalizeRings(coordinates) {
    if (!Array.isArray(coordinates) || coordinates.length == 0) return [];
    var first = coordinates[0];
    if (Array.isArray(first) && first.length > 0 && !Array.isArray(first[0])) {
        return [coordinates]; // 单环，包一层
    }
    return coordinates;
}

// 创建/复用图形图层(不注册进 MapComm 的 layers 数组，避免被 addGQMark 里的 destroy() 清掉)
function createGraphicsLayer(layerId) {
    var m = window.myMap;
    var layer = null;
    if (m != null) {
        layer = m.getLayer(layerId);
        if (layer != null) {
            layer.clear();
        } else {
            layer = m.addLayer(new esri.layers.GraphicsLayer({ id: layerId }));
        }
        // 从 MapComm 的 layers 数组里剔除，防止 addGQMark 里的 destroy() 清掉；
        // 切路由时的清空由 TableRiver 的 onUnmounted 显式调用 removeRiverDistrictLayers() 处理
        var idx = layers.indexOf(layer);
        while (idx > -1) {
            layers.splice(idx, 1);
            idx = layers.indexOf(layer);
        }
    }
    return layer;
}

// 清除水利片/河道图层
function removeRiverDistrictLayers() {
    var m = window.myMap;
    if (m != null) {
        ["waterDistrictLayer", "riverBufferLayer"].forEach(function (id) {
            var layer = m.getLayer(id);
            if (layer != null) { layer.clear(); }
        });
    }
}

// 根据名称绘制水利片区(上海市水利片区.json)
function addWaterDistrictMark(strName) {
    var layerId = "waterDistrictLayer";
    var layer = createGraphicsLayer(layerId);
    if (SetNull(layer) != "") { layer.clear(); }
    setTimeout(function () {
        require([
            "esri/geometry/Polygon",
            "esri/graphic",
            "esri/Color",
            "esri/symbols/SimpleFillSymbol",
            "esri/symbols/SimpleLineSymbol",
            "esri/symbols/TextSymbol",
            "esri/symbols/Font",
            "dojo/domReady!"
        ], function (Polygon, Graphic, Color, SimpleFillSymbol, SimpleLineSymbol, TextSymbol, Font) {
            var features = WaterDistrict.features || [];
            var matched = false;
            features.forEach(function (feature) {
                try {
                    var name = feature.properties.NAME;
                    if (SetNull(strName) != "" && name != strName) { return; }
                    matched = true;
                    var rings = normalizeRings(feature.geometry.coordinates);
                    if (rings.length == 0) { return; }
                    var polygon = new Polygon(rings);

                    // 外圈光晕（宽、淡）
                    var glowSymbol = new SimpleFillSymbol(
                        SimpleFillSymbol.STYLE_SOLID,
                        new SimpleLineSymbol(SimpleLineSymbol.STYLE_SOLID, new Color([0, 160, 200, 0.35]), 4),
                        new Color([0, 0, 0, 0])
                    );
                    layer.add(new Graphic(polygon, glowSymbol, null, null));

                    // 主边框（细、亮）+ 淡填充
                    var fillSymbol = new SimpleFillSymbol(
                        SimpleFillSymbol.STYLE_SOLID,
                        new SimpleLineSymbol(SimpleLineSymbol.STYLE_SOLID, new Color([0, 229, 255, 0.85]), 1.5),
                        new Color([0, 180, 210, 0.10])
                    );
                    layer.add(new Graphic(polygon, fillSymbol, feature.properties, null));

                    // 中心点标注片区名称
                    var centroid = polygon.getCentroid();
                    if (centroid != null) {
                        console.error(name, centroid.x, centroid.y);
                        var font = new Font("14px", Font.STYLE_NORMAL, Font.VARIANT_NORMAL, "bold");
                        var textSymbol = new TextSymbol(name, font, new Color([255, 255, 255]));
                        textSymbol.setAlign(TextSymbol.ALIGN_MIDDLE);
                        textSymbol.setHaloColor(new Color([0, 0, 0]));
                        textSymbol.setHaloSize(1);
                        layer.add(new Graphic(centroid, textSymbol, null, null));
                    }
                } catch (e) {
                    console.error("水利片绘制异常", name, e);
                }
            });
            console.log("水利片绘制完成, 入参:", strName, "匹配数:", matched, "图层graphics数:", layer.graphics.length);
            if (SetNull(strName) != "" && !matched) {
                console.warn("水利片区未匹配到:" + strName + "，请核对表格 stnm 与 json 的 NAME");
            }
        });
    }, 100);
}

// 根据名称绘制河道(黄浦江/苏州河,黄浦江苏州河2000.json)
function addRiverBufferMark(strName) {
    var layerId = "riverBufferLayer";
    var layer = createGraphicsLayer(layerId);
    if (SetNull(layer) != "") { layer.clear(); }
    setTimeout(function () {
        require([
            "esri/geometry/Polygon",
            "esri/graphic",
            "esri/Color",
            "esri/symbols/SimpleFillSymbol",
            "esri/symbols/SimpleLineSymbol",
            "dojo/domReady!"
        ], function (Polygon, Graphic, Color, SimpleFillSymbol, SimpleLineSymbol) {
            var features = RiverBuffer.features || [];
            var matched = false;
            features.forEach(function (feature) {
                try {
                    var name = feature.properties.ENNM;
                    if (SetNull(strName) != "" && name != strName) { return; }
                    matched = true;
                    var rings = normalizeRings(feature.geometry.coordinates);
                    if (rings.length == 0) { return; }
                    var polygon = new Polygon(rings);
                    var fillSymbol = new SimpleFillSymbol(
                        SimpleFillSymbol.STYLE_SOLID,
                        new SimpleLineSymbol(SimpleLineSymbol.STYLE_SOLID, new Color([0, 255, 255]), 2),
                        new Color([0, 255, 255, 0.35])
                    );
                    layer.add(new Graphic(polygon, fillSymbol, feature.properties, null));
                } catch (e) {
                    console.error("河道绘制异常", name, e);
                }
            });
            console.log("河道绘制完成, 入参:", strName, "匹配数:", matched, "图层graphics数:", layer.graphics.length);
            if (SetNull(strName) != "" && !matched) {
                console.warn("河道未匹配到:" + strName + "，请核对表格 stnm 与 json 的 ENNM");
            }
        });
    }, 100);
}

export {
    addWaterDistrictMark,
    addRiverBufferMark,
    removeRiverDistrictLayers,
    addSWMark,
    addYLMark,
    addGQMark,
    addSLMark,
    addYBSWMark,
    addLLMark,
    readJosn,
    addDWMark,
    chageHpjSzhBG,
    addBJLLMark,
    showhideShanghaiArea,
    addSHPolygonSZY,
    addSTLLSWMark,
    addSHAreaPolygonSZY,
    addXunjianPointMark,
    addWQMark,
    addXSLMark,
    addXSLMarkNew,
    addHNWKMark,
    highlightXSLabel,
    queryCompleteSWLL,
    MapRainfallArea,
    MapRainfall,
    MapRainfallSing
}