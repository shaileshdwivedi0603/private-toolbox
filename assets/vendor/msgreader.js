/* Bundled by scripts/bundle_msgreader.py from @kenjiuno/msgreader 1.29.0 (Apache-2.0), @kenjiuno/decompressrtf 0.1.4 (BSD-2-Clause).
 * Licenses: assets/vendor/msgreader.LICENSE.txt, assets/vendor/decompressrtf.LICENSE.txt.
 * iconv-lite is replaced by TextDecoder (decoding only). */
(function () {
  var iconv = {
    decode: function (bytes, label) { return new TextDecoder(label).decode(bytes); },
    encode: function () { throw new Error('Encoding to legacy character sets is not supported here'); }
  };
  var definitions = {
    "decompressrtf/index": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.decompressRTF = void 0;
var Stream = /** @class */ (function () {
    function Stream(buf) {
        this.buf = buf;
    }
    Stream.prototype.readInt32LE = function (offset) {
        var value = (this.buf[offset] & 255)
            | ((this.buf[offset + 1] & 255) << 8)
            | ((this.buf[offset + 2] & 255) << 16)
            | ((this.buf[offset + 3] & 255) << 24);
        return value;
    };
    Stream.prototype.readUInt16BE = function (offset) {
        var value = ((this.buf[offset] & 255) << 8)
            | (this.buf[offset + 1] & 255);
        return value;
    };
    Stream.prototype.readUInt8 = function (offset) {
        var value = this.buf[offset] & 255;
        return value;
    };
    Stream.prototype.writeUInt8 = function (value, offset) {
        this.buf[offset] = value & 255;
    };
    return Stream;
}());
/**
 * Decompress PR_RTF_COMPRESSED (PidTagRtfCompressed) data
 *
 * Check these:
 *
 * - The Compressed RTF Format
 *   https://www.freeutils.net/source/jtnef/rtfcompressed
 *
 * - 2.1.3.1 RTF Compression Format
 *   https://msdn.microsoft.com/en-us/library/ee159164(v=exchg.80).aspx
 *
 */
function decompressRTF(inputArray) {
    if (inputArray.length < 16) {
        throw new Error("At least 16 bytes");
    }
    var input = new Stream(inputArray);
    var fileSize = input.readInt32LE(0);
    var rawSize = input.readInt32LE(4);
    var compType = input.readInt32LE(8);
    var crc = input.readInt32LE(12);
    var COMPRESSED = 0x75465A4C;
    var UNCOMPRESSED = 0x414C454D;
    if (compType == COMPRESSED) {
        var initialDictionary = "{\\rtf1\\ansi\\mac\\deff0\\deftab720{\\fonttbl;}{\\f0\\fnil \\froman \\fswi"
            + "ss \\fmodern \\fscript \\fdecor MS Sans SerifSymbolArialTimes New Ro"
            + "manCourier{\\colortbl\\red0\\green0\\blue0\r\n\\par \\pard\\plain\\f0\\fs20\\"
            + "b\\i\\u\\tab\\tx";
        //if (initialDictionary.length != 207) throw new Error("Fix initialDictionary!");
        var outputArray = []; // automatically expanded
        var output = new Stream(outputArray);
        var outPos = 0;
        var inPos = 16;
        var control = void 0;
        for (var x = 0; x < initialDictionary.length; x += 1) {
            output.writeUInt8(initialDictionary.charCodeAt(x), outPos);
            outPos += 1;
        }
        var inEnd = fileSize + 4;
        for (var run_1 = 0; inPos < inEnd; run_1 = (run_1 + 1) & 7) {
            if (0 == run_1) {
                control = input.readUInt8(inPos);
                inPos += 1;
            }
            if (0 != ((1 << run_1) & control)) {
                // dictionary
                var token = input.readUInt16BE(inPos);
                inPos += 2;
                var offset = token >> 4;
                var length_1 = (token & 15) + 2;
                var readPos = (outPos & (~4095)) + offset;
                if (readPos == outPos) {
                    break;
                }
                if (readPos > outPos) {
                    readPos -= 4096;
                }
                for (var x = 0; x < length_1; x += 1) {
                    var octet = output.readUInt8(readPos);
                    output.writeUInt8(octet, outPos);
                    readPos += 1;
                    outPos += 1;
                }
            }
            else {
                // literal
                var octet = input.readUInt8(inPos);
                output.writeUInt8(octet, outPos);
                inPos += 1;
                outPos += 1;
            }
        }
        return outputArray.slice(initialDictionary.length);
    }
    else if (compType == UNCOMPRESSED) {
        return inputArray.slice(16, 16 + rawSize);
    }
    else {
        throw new Error("Either COMPRESSED or UNCOMPRESSED");
    }
}
exports.decompressRTF = decompressRTF;

    },
    "msgreader/AppointmentRecurParser": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OverrideFlags = exports.EndType = exports.CalendarType = exports.PatternType = exports.RecurFrequency = void 0;
exports.parse = parse;
/**
 * RecurFrequency
 *
 * @see [[MS-OXOCAL]: RecurrencePattern Structure | Microsoft Learn](https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxocal/cf7153b4-f8b5-4cb6-bf14-e78d21f94814)
 */
var RecurFrequency;
(function (RecurFrequency) {
    RecurFrequency[RecurFrequency["Daily"] = 8202] = "Daily";
    RecurFrequency[RecurFrequency["Weekly"] = 8203] = "Weekly";
    RecurFrequency[RecurFrequency["Monthly"] = 8204] = "Monthly";
    RecurFrequency[RecurFrequency["Yearly"] = 8205] = "Yearly";
})(RecurFrequency || (exports.RecurFrequency = RecurFrequency = {}));
/**
 * PatternType
 *
 * @see [[MS-OXOCAL]: RecurrencePattern Structure | Microsoft Learn](https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxocal/cf7153b4-f8b5-4cb6-bf14-e78d21f94814)
 */
var PatternType;
(function (PatternType) {
    /**
     * The event has a daily recurrence.
     */
    PatternType[PatternType["Day"] = 0] = "Day";
    /**
     * The event has a weekly recurrence.
     */
    PatternType[PatternType["Week"] = 1] = "Week";
    /**
     * The event has a monthly recurrence.
     */
    PatternType[PatternType["Month"] = 2] = "Month";
    /**
     * The event has a month-end recurrence.
     */
    PatternType[PatternType["MonthEnd"] = 4] = "MonthEnd";
    /**
     * The event has an every nth month pattern.
     */
    PatternType[PatternType["MonthNth"] = 3] = "MonthNth";
    /**
     * The event has a monthly recurrence in the Hijri calendar.
     * For this value in the PatternType field, the value of the CalendarType field SHOULD be set to 0x0000.
     */
    PatternType[PatternType["HjMonth"] = 10] = "HjMonth";
    /**
     * The event has an every nth month pattern in the Hijri calendar.
     * For this value in the PatternType field, the value of the CalendarType field MUST be set to 0x0000.
     */
    PatternType[PatternType["HjMonthNth"] = 11] = "HjMonthNth";
    /**
     * The event has a month end recurrence in the Hijri calendar.
     * For this value in the PatternType field, the value of the CalendarType field MUST be set to 0x0000.
     */
    PatternType[PatternType["HjMonthEnd"] = 12] = "HjMonthEnd";
})(PatternType || (exports.PatternType = PatternType = {}));
var CalendarType;
(function (CalendarType) {
    /**
     * The default value for the calendar type is Gregorian.
     */
    CalendarType[CalendarType["Default"] = 0] = "Default";
    /**
     * Gregorian (localized) calendar
     */
    CalendarType[CalendarType["CAL_GREGORIAN"] = 1] = "CAL_GREGORIAN";
    /**
     * Gregorian (U.S.) calendar
     */
    CalendarType[CalendarType["CAL_GREGORIAN_US"] = 2] = "CAL_GREGORIAN_US";
    /**
     * Japanese Emperor era calendar
     */
    CalendarType[CalendarType["CAL_JAPAN"] = 3] = "CAL_JAPAN";
    /**
     * Taiwan calendar
     */
    CalendarType[CalendarType["CAL_TAIWAN"] = 4] = "CAL_TAIWAN";
    /**
     * Korean Tangun era calendar
     */
    CalendarType[CalendarType["CAL_KOREA"] = 5] = "CAL_KOREA";
    /**
     * Hijri (Arabic Lunar) calendar
     */
    CalendarType[CalendarType["CAL_HIJRI"] = 6] = "CAL_HIJRI";
    /**
     * Thai calendar
     */
    CalendarType[CalendarType["CAL_THAI"] = 7] = "CAL_THAI";
    /**
     * Hebrew lunar calendar
     */
    CalendarType[CalendarType["CAL_HEBREW"] = 8] = "CAL_HEBREW";
    /**
     * Gregorian Middle East French calendar
     */
    CalendarType[CalendarType["CAL_GREGORIAN_ME_FRENCH"] = 9] = "CAL_GREGORIAN_ME_FRENCH";
    /**
     * Gregorian Arabic calendar
     */
    CalendarType[CalendarType["CAL_GREGORIAN_ARABIC"] = 10] = "CAL_GREGORIAN_ARABIC";
    /**
     * Gregorian transliterated English calendar
     */
    CalendarType[CalendarType["CAL_GREGORIAN_XLIT_ENGLISH"] = 11] = "CAL_GREGORIAN_XLIT_ENGLISH";
    /**
     * Gregorian transliterated French calendar
     */
    CalendarType[CalendarType["CAL_GREGORIAN_XLIT_FRENCH"] = 12] = "CAL_GREGORIAN_XLIT_FRENCH";
    /**
     * Japanese lunar calendar
     */
    CalendarType[CalendarType["CAL_LUNAR_JAPANESE"] = 14] = "CAL_LUNAR_JAPANESE";
    /**
     * Chinese lunar calendar
     */
    CalendarType[CalendarType["CAL_CHINESE_LUNAR"] = 15] = "CAL_CHINESE_LUNAR";
    /**
     * Saka era calendar
     */
    CalendarType[CalendarType["CAL_SAKA"] = 16] = "CAL_SAKA";
    /**
     * Lunar ETO Chinese calendar
     */
    CalendarType[CalendarType["CAL_LUNAR_ETO_CHN"] = 17] = "CAL_LUNAR_ETO_CHN";
    /**
     * Lunar ETO Korean calendar
     */
    CalendarType[CalendarType["CAL_LUNAR_ETO_KOR"] = 18] = "CAL_LUNAR_ETO_KOR";
    /**
     * Lunar Rokuyou calendar
     */
    CalendarType[CalendarType["CAL_LUNAR_ROKUYOU"] = 19] = "CAL_LUNAR_ROKUYOU";
    /**
     * Korean lunar calendar
     */
    CalendarType[CalendarType["CAL_LUNAR_KOREAN"] = 20] = "CAL_LUNAR_KOREAN";
    /**
     * Um Al Qura calendar
     */
    CalendarType[CalendarType["CAL_UMALQURA"] = 23] = "CAL_UMALQURA";
})(CalendarType || (exports.CalendarType = CalendarType = {}));
var EndType;
(function (EndType) {
    EndType[EndType["EndAfterDate"] = 8225] = "EndAfterDate";
    EndType[EndType["EndAfterNOccurrences"] = 8226] = "EndAfterNOccurrences";
    EndType[EndType["NeverEnd"] = 8227] = "NeverEnd";
    EndType[EndType["NeverEnd2"] = 4294967295] = "NeverEnd2";
})(EndType || (exports.EndType = EndType = {}));
/**
 * OverrideFlags
 *
 * @see [[MS-OXOCAL]: ExceptionInfo Structure | Microsoft Learn](https://learn.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxocal/0980d033-3bf1-43e9-a1e6-af51c564e24a)
 */
var OverrideFlags;
(function (OverrideFlags) {
    /**
     * Indicates that the Subject, SubjectLength, and SubjectLength2 fields are present.
     */
    OverrideFlags[OverrideFlags["ARO_SUBJECT"] = 1] = "ARO_SUBJECT";
    /**
     * Indicates that the MeetingType field is present.
     */
    OverrideFlags[OverrideFlags["ARO_MEETINGTYPE"] = 2] = "ARO_MEETINGTYPE";
    /**
     * Indicates that the ReminderDelta field is present.
     */
    OverrideFlags[OverrideFlags["ARO_REMINDERDELTA"] = 4] = "ARO_REMINDERDELTA";
    /**
     * Indicates that the ReminderSet field is present.
     */
    OverrideFlags[OverrideFlags["ARO_REMINDER"] = 8] = "ARO_REMINDER";
    /**
     * Indicates that the Location, LocationLength, and LocationLength2 fields are present.
     */
    OverrideFlags[OverrideFlags["ARO_LOCATION"] = 16] = "ARO_LOCATION";
    /**
     * Indicates that the BusyStatus field is present.
     */
    OverrideFlags[OverrideFlags["ARO_BUSYSTATUS"] = 32] = "ARO_BUSYSTATUS";
    /**
     * Indicates that the attachment field is present.
     */
    OverrideFlags[OverrideFlags["ARO_ATTACHMENT"] = 64] = "ARO_ATTACHMENT";
    /**
     * Indicates that the SubType field is present.
     */
    OverrideFlags[OverrideFlags["ARO_SUBTYPE"] = 128] = "ARO_SUBTYPE";
    /**
     * Indicates that the AppointmentColor field is present.
     */
    OverrideFlags[OverrideFlags["ARO_APPTCOLOR"] = 256] = "ARO_APPTCOLOR";
    /**
     * Indicates that the Exception Embedded Message object has the PidTagRtfCompressed property
     * ([MS-OXCMSG] section 2.2.1.56.4) set on it.
     */
    OverrideFlags[OverrideFlags["ARO_EXCEPTIONAL_BODY"] = 512] = "ARO_EXCEPTIONAL_BODY";
})(OverrideFlags || (exports.OverrideFlags = OverrideFlags = {}));
;
function parseRecurrencePattern(ds) {
    var ReaderVersion = ds.readUint16();
    if (ReaderVersion !== 0x3004) {
        throw new Error("ReaderVersion not supported");
    }
    var WriterVersion = ds.readUint16();
    if (WriterVersion !== 0x3004) {
        throw new Error("WriterVersion not supported");
    }
    var recurFrequency = ds.readUint16();
    var patternType = ds.readUint16();
    var calendarType = ds.readUint16();
    var firstDateTime = ds.readUint32();
    var period = ds.readUint32();
    var slidingFlag = ds.readUint32();
    var patternTypeWeek = undefined;
    var patternTypeMonth = undefined;
    var patternTypeMonthNth = undefined;
    if (false) { }
    else if (false
        || patternType === PatternType.Week) {
        patternTypeWeek = {
            dayOfWeekBits: ds.readUint32(),
        };
    }
    else if (false
        || patternType === PatternType.Month
        || patternType === PatternType.MonthEnd
        || patternType === PatternType.HjMonth
        || patternType === PatternType.HjMonthEnd) {
        patternTypeMonth = {
            day: ds.readUint32(),
        };
    }
    else if (false
        || patternType === PatternType.MonthNth
        || patternType === PatternType.HjMonthNth) {
        patternTypeMonthNth = {
            dayOfWeekBits: ds.readUint32(),
            n: ds.readUint32(),
        };
    }
    var endType = ds.readUint32();
    var occurrenceCount = ds.readUint32();
    var firstDOW = ds.readUint32();
    var deletedInstanceCount = ds.readUint32();
    var deletedInstanceDates = Array.from(ds.readUint32Array(deletedInstanceCount));
    var modifiedInstanceCount = ds.readUint32();
    var modifiedInstanceDates = Array.from(ds.readUint32Array(modifiedInstanceCount));
    var startDate = ds.readUint32();
    var endDate = ds.readUint32();
    return Object.assign({
        recurFrequency: recurFrequency,
        patternType: patternType,
        calendarType: calendarType,
        firstDateTime: firstDateTime,
        period: period,
        slidingFlag: slidingFlag,
        endType: endType,
        occurrenceCount: occurrenceCount,
        firstDOW: firstDOW,
        deletedInstanceDates: deletedInstanceDates,
        modifiedInstanceDates: modifiedInstanceDates,
        startDate: startDate,
        endDate: endDate,
    }, patternTypeWeek ? { patternTypeWeek: patternTypeWeek } : {}, patternTypeMonth ? { patternTypeMonth: patternTypeMonth } : {}, patternTypeMonthNth ? { patternTypeMonthNth: patternTypeMonthNth } : {});
}
/**
 * @internal
 */
function parse(ds, ansiEncoding) {
    var recurrencePattern = parseRecurrencePattern(ds);
    var readerVersion2 = ds.readUint32();
    if (readerVersion2 !== 0x3006) {
        throw new Error("ReaderVersion2 not supported");
    }
    var writerVersion2 = ds.readUint32();
    if (writerVersion2 < 0x3006) {
        throw new Error("WriterVersion2 not supported");
    }
    var startTimeOffset = ds.readUint32();
    var endTimeOffset = ds.readUint32();
    var exceptionCount = ds.readUint16();
    var exceptionInfo = [];
    for (var x = 0; x < exceptionCount; x++) {
        var startDateTime = ds.readUint32();
        var endDateTime = ds.readUint32();
        var originalStartTime = ds.readUint32();
        var overrideFlags = ds.readUint16();
        var subject = undefined;
        if (overrideFlags & OverrideFlags.ARO_SUBJECT) {
            var subjectLength = ds.readUint16();
            var subjectLength2 = ds.readUint16();
            if (subjectLength - 1 !== subjectLength2) {
                throw new Error("subjectLength ".concat(subjectLength, " and subjectLength2 ").concat(subjectLength2, " are not close!"));
            }
            subject = ds.readString(subjectLength2, ansiEncoding);
        }
        var meetingType = undefined;
        if (overrideFlags & OverrideFlags.ARO_MEETINGTYPE) {
            meetingType = ds.readUint32();
        }
        var reminderDelta = undefined;
        if (overrideFlags & OverrideFlags.ARO_REMINDERDELTA) {
            reminderDelta = ds.readUint32();
        }
        var reminderSet = undefined;
        if (overrideFlags & OverrideFlags.ARO_REMINDER) {
            reminderSet = ds.readUint32();
        }
        var location_1 = undefined;
        if (overrideFlags & OverrideFlags.ARO_LOCATION) {
            var locationLength = ds.readUint16();
            var locationLength2 = ds.readUint16();
            if (locationLength - 1 !== locationLength2) {
                throw new Error("locationLength ".concat(locationLength, " and locationLength2 ").concat(locationLength2, " are not close!"));
            }
            location_1 = ds.readString(locationLength2, ansiEncoding);
        }
        var busyStatus = undefined;
        if (overrideFlags & OverrideFlags.ARO_BUSYSTATUS) {
            busyStatus = ds.readUint32();
        }
        var attachment = undefined;
        if (overrideFlags & OverrideFlags.ARO_ATTACHMENT) {
            attachment = ds.readUint32();
        }
        var subType = undefined;
        if (overrideFlags & OverrideFlags.ARO_SUBTYPE) {
            subType = ds.readUint32();
        }
        var appointmentColor = undefined;
        if (overrideFlags & OverrideFlags.ARO_APPTCOLOR) {
            appointmentColor = ds.readUint32();
        }
        exceptionInfo.push(Object.assign({
            startDateTime: startDateTime,
            endDateTime: endDateTime,
            originalStartTime: originalStartTime,
            overrideFlags: overrideFlags,
        }, subject ? { subject: subject } : {}, meetingType ? { meetingType: meetingType } : {}, reminderDelta ? { reminderDelta: reminderDelta } : {}, reminderSet ? { reminderSet: reminderSet } : {}, location_1 ? { location: location_1 } : {}, busyStatus ? { busyStatus: busyStatus } : {}, attachment ? { attachment: attachment } : {}, subType ? { subType: subType } : {}, appointmentColor ? { appointmentColor: appointmentColor } : {}));
    }
    var reservedBlock1Size = ds.readUint32();
    if (reservedBlock1Size !== 0) {
        throw new Error("reservedBlock1Size ".concat(reservedBlock1Size, " is not zero, AppointmentRecur is broken"));
    }
    for (var x = 0; x < exceptionCount; x++) {
        var one = exceptionInfo[x];
        if (0x00003009 <= writerVersion2) {
            var changeHighlightSize = ds.readUint32();
            one.changeHighlight = ds.readUint32();
            ds.position += changeHighlightSize - 4;
        }
        var reservedBlockEE1Size = ds.readUint32();
        if (reservedBlockEE1Size !== 0) {
            throw new Error("reservedBlockEE1Size ".concat(reservedBlockEE1Size, " is not zero, AppointmentRecur is broken"));
        }
        if (one.overrideFlags & (OverrideFlags.ARO_SUBJECT | OverrideFlags.ARO_LOCATION)) {
            var startDateTime = ds.readUint32();
            var endDateTime = ds.readUint32();
            var originalStartDate = ds.readUint32();
            if (one.overrideFlags & (OverrideFlags.ARO_SUBJECT)) {
                var wideCharSubjectLength = ds.readUint16();
                one.subject = ds.readUCS2String(wideCharSubjectLength);
            }
            if (one.overrideFlags & (OverrideFlags.ARO_LOCATION)) {
                var wideCharLocationLength = ds.readUint16();
                one.location = ds.readUCS2String(wideCharLocationLength);
            }
            var reservedBlockEE2Size = ds.readUint32();
            if (reservedBlockEE2Size !== 0) {
                throw new Error("reservedBlockEE2Size ".concat(reservedBlockEE2Size, " is not zero, AppointmentRecur is broken"));
            }
        }
    }
    var reservedBlock2Size = ds.readUint32();
    if (reservedBlock2Size !== 0) {
        throw new Error("reservedBlock2Size ".concat(reservedBlock2Size, " is not zero, AppointmentRecur is broken"));
    }
    return {
        recurrencePattern: recurrencePattern,
        startTimeOffset: startTimeOffset,
        endTimeOffset: endTimeOffset,
        exceptionInfo: exceptionInfo,
    };
}

    },
    "msgreader/Burner": function (module, exports, require) {
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.burn = burn;
var Reader_1 = require("./Reader");
var DataStream_1 = __importDefault(require("./DataStream"));
var const_1 = __importDefault(require("./const"));
function RoundUpto4096(num) {
    return (num + 4095) & (~4095);
}
function RoundUpto512(bytes) {
    return (bytes + 511) & (~511);
}
function RoundUpto64(bytes) {
    return (bytes + 63) & (~63);
}
function repeatValue(value, count) {
    var array = [];
    for (var x = 0; x < count; x++) {
        array.push(value);
    }
    return array;
}
var LiteFat = /** @class */ (function () {
    function LiteFat(source) {
        this.sectors = source;
    }
    LiteFat.prototype.allocate = function (count) {
        var first = this.sectors.length;
        for (var x = 0; x < count; x++) {
            var next = (x + 1 === count) ? -2 : first + x + 1;
            this.sectors.push(next);
        }
        return first;
    };
    LiteFat.prototype.allocateAs = function (count, value) {
        var first = this.sectors.length;
        for (var x = 0; x < count; x++) {
            this.sectors.push(value);
        }
        return first;
    };
    LiteFat.prototype.finalize = function (boundary, value) {
        var num = (boundary - (this.sectors.length % boundary)) % boundary;
        for (; num >= 1; num -= 1) {
            this.sectors.push(value);
        }
        return this;
    };
    LiteFat.prototype.count = function () {
        return this.sectors.length;
    };
    return LiteFat;
}());
var LiteBurner = /** @class */ (function () {
    function LiteBurner(entries) {
        this.fat = new LiteFat([]);
        this.miniFat = new LiteFat([]);
        this.liteEnts = entries
            .map(function (it) { return ({
            entry: it,
            left: -1,
            right: -1,
            child: -1,
            firstSector: 0,
            isMini: it.length < 4096,
            isRed: false,
        }); });
        this.buildTree(0);
        var entriesFirstSector = this.fat.allocate(RoundUpto512(128 * this.liteEnts.length) / 512);
        for (var _i = 0, _a = this.liteEnts
            .filter(function (it) { return true
            && it.entry.type == Reader_1.TypeEnum.DOCUMENT
            && it.isMini === false; }); _i < _a.length; _i++) {
            var liteEnt = _a[_i];
            liteEnt.firstSector = (liteEnt.entry.length === 0)
                ? -2
                : this.fat.allocate(RoundUpto512(liteEnt.entry.length) / 512);
        }
        for (var _b = 0, _c = this.liteEnts
            .filter(function (it) { return true
            && it.entry.type == Reader_1.TypeEnum.DOCUMENT
            && it.isMini === true; }); _b < _c.length; _b++) {
            var liteEnt = _c[_b];
            liteEnt.firstSector = (liteEnt.entry.length === 0)
                ? -2
                : this.miniFat.allocate(RoundUpto64(liteEnt.entry.length) / 64);
        }
        var numMiniFatSectors = RoundUpto512(4 * this.miniFat.count()) / 512;
        var firstMiniFatSector = (numMiniFatSectors !== 0)
            ? this.fat.allocate(numMiniFatSectors)
            : -2;
        var bytesMiniFat = 64 * this.miniFat.count();
        var firstMiniDataSector = this.fat.allocate(RoundUpto512(bytesMiniFat) / 512);
        this.liteEnts[0].firstSector = firstMiniDataSector;
        var firstFatSector = this.fat.allocateAs(RoundUpto512(4 * (this.fat.count() + this.fat.count() / 128 + this.fat.count() / (128 * 109))) / 512, -3);
        var numFatSectors = this.fat.count() - firstFatSector;
        var numDifatSectors = (numFatSectors > 109)
            ? RoundUpto512(4 * Math.floor((numFatSectors - 109) / 127 * 128)) / 512
            : 0;
        var firstDifatSector = (numDifatSectors !== 0)
            ? this.fat.allocateAs(numDifatSectors, -4)
            : -2;
        var array = new ArrayBuffer(512 * (1 + this.fat.count()));
        var ds = new DataStream_1.default(array, 0, DataStream_1.default.LITTLE_ENDIAN);
        ds.dynamicSize = false;
        this.miniFat.finalize(512 / 4, -1);
        var difat1 = [];
        var difat2 = [];
        {
            var x = 0;
            for (; x < 109 && x < numFatSectors; x++) {
                difat1.push(firstFatSector + x);
            }
            var nextDifatSector = firstDifatSector + 1;
            for (; x < numFatSectors; x++) {
                difat2.push(firstFatSector + x);
                var remain = (difat2.length & 127);
                if (remain === 127) {
                    difat2.push(nextDifatSector);
                    nextDifatSector++;
                }
            }
            while (true) {
                var remain = (difat2.length & 127);
                if (remain === 0) {
                    break;
                }
                difat2.push((remain === 127) ? -2 : -1);
            }
        }
        // header
        {
            ds.seek(0);
            ds.writeUint8Array(const_1.default.FILE_HEADER);
            ds.seek(0x18);
            ds.writeUint16(0x3E); //ushort MinorVersion
            ds.writeUint16(0x03); //ushort MajorVersion
            ds.writeUint16(0xFFFE); //ushort ByteOrder
            ds.writeUint16(9); //ushort SectorShift
            ds.writeUint16(6); //ushort MiniSectorShift
            ds.seek(0x2C);
            ds.writeInt32(numFatSectors); //int32 NumberOfFATSectors
            ds.writeInt32(entriesFirstSector); //int32 FirstDirectorySectorLocation
            ds.seek(0x38);
            ds.writeInt32(4096); //int32 MiniStreamCutoffSize
            ds.writeInt32(firstMiniFatSector); //int32 FirstMiniFATSectorLocation
            ds.writeInt32(numMiniFatSectors); //int32 NumberOfMiniFATSectors
            ds.writeInt32(firstDifatSector); //int32 FirstDIFATSectorLocation
            ds.writeInt32(numDifatSectors); //int32 NumberOfDIFATSectors
            var x = 0;
            for (; x < difat1.length; x++) {
                ds.writeInt32(difat1[x]); //int32 DIFAT[x]
            }
            for (; x < 109; x++) {
                ds.writeInt32(-1); //int32 DIFAT[x]
            }
        }
        // entries
        for (var x = 0; x < this.liteEnts.length; x++) {
            var liteEnt = this.liteEnts[x];
            var pos = 512 * (1 + entriesFirstSector) + 128 * x;
            ds.seek(pos);
            ds.writeUCS2String(liteEnt.entry.name, undefined, undefined);
            var numBytesName = ds.position - pos;
            ds.seek(pos + 0x40);
            ds.writeUint16(Math.min(64, numBytesName + 2));
            ds.writeUint8(liteEnt.entry.type);
            ds.writeUint8(liteEnt.isRed ? 0 : 1);
            ds.writeInt32(liteEnt.left);
            ds.writeInt32(liteEnt.right);
            ds.writeInt32(liteEnt.child);
            if (x === 0) {
                ds.seek(pos + 0x50);
                ds.writeUint8Array([0x0B, 0x0D, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46]);
            }
            var length_1 = (x === 0)
                ? bytesMiniFat
                : liteEnt.entry.length;
            var firstSector = (length_1 !== 0)
                ? liteEnt.firstSector
                : (liteEnt.entry.type === Reader_1.TypeEnum.DIRECTORY ? 0 : -2);
            ds.seek(pos + 0x74);
            ds.writeInt32(firstSector);
            ds.writeInt32(length_1);
        }
        for (var _d = 0, _e = this.liteEnts
            .filter(function (it) { return true
            && it.entry.type == Reader_1.TypeEnum.DOCUMENT
            && it.isMini === false; }); _d < _e.length; _d++) {
            var liteEnt = _e[_d];
            var bytes = liteEnt.entry.binaryProvider && liteEnt.entry.binaryProvider() || [];
            ds.seek(512 * (1 + liteEnt.firstSector));
            ds.writeUint8Array(bytes);
        }
        for (var _f = 0, _g = this.liteEnts
            .filter(function (it) { return true
            && it.entry.type == Reader_1.TypeEnum.DOCUMENT
            && it.isMini === true; }); _f < _g.length; _f++) {
            var liteEnt = _g[_f];
            var bytes = liteEnt.entry.binaryProvider && liteEnt.entry.binaryProvider() || [];
            ds.seek(512 * (1 + firstMiniDataSector) + 64 * liteEnt.firstSector);
            ds.writeUint8Array(bytes);
        }
        // minifat
        ds.seek(512 * (1 + firstMiniFatSector));
        ds.writeInt32Array(this.miniFat.sectors);
        // fat
        this.fat.finalize(512 / 4, -1);
        ds.seek(512 * (1 + firstFatSector));
        ds.writeInt32Array(this.fat.sectors);
        // difat
        if (numDifatSectors >= 1) {
            ds.seek(512 * (1 + firstDifatSector));
            ds.writeInt32Array(difat2);
        }
        this.array = array;
    }
    /**
     * CFBF dedicated name comparer
     *
     * - At first compare UTF-16 length.
     * - Then compare upper cased UTF-16 string.
     */
    LiteBurner.prototype.compareName = function (a, b) {
        var t = a.length - b.length;
        if (t === 0) {
            var x = a.toUpperCase();
            var y = b.toUpperCase();
            if (x > y) {
                t = 1;
            }
            else if (x < y) {
                t = -1;
            }
        }
        return t;
    };
    /**
     * Build the directory tree.
     *
     * @param dirIndex The index of the directory entry to be built.
     */
    LiteBurner.prototype.buildTree = function (dirIndex) {
        var _this = this;
        var liteEnts = this.liteEnts;
        var liteEntry = liteEnts[dirIndex];
        if (liteEntry.entry.type === Reader_1.TypeEnum.DOCUMENT) {
            throw new Error("It must be a storage!");
        }
        // Array.sort is destructive, so copy it by concat() before changing
        var children = (liteEntry.entry.children || []).concat();
        if (1 <= children.length) {
            children.sort(function (a, b) {
                return _this.compareName(liteEnts[a].entry.name, liteEnts[b].entry.name);
            });
            // (     | 0   )
            // (   0 | 1   )
            // (   0 | 1 2 )
            // (left, right), returns first right node
            var split2_1 = function (start, end, isRed) {
                if (start < end) {
                    var midNum = Math.floor((start + end) / 2);
                    var entryIndex = children[midNum];
                    var entry = liteEnts[entryIndex];
                    entry.isRed = isRed;
                    entry.left = split2_1(start, midNum, !isRed);
                    entry.right = split2_1(midNum + 1, end, !isRed);
                    return entryIndex;
                }
                else {
                    return -1;
                }
            };
            // (     | 0 |     )
            // (     | 0 | 1   )
            // (   0 | 1 | 2   )
            // (   0 | 1 | 2 3 )
            // ( 0 1 | 2 | 3 4 )
            // (left, root, right), returns root node
            var split3 = function () {
                var midNum = Math.floor(children.length / 2);
                var entryIndex = children[midNum];
                var entry = liteEnts[entryIndex];
                entry.isRed = false;
                entry.left = split2_1(0, midNum, true);
                entry.right = split2_1(midNum + 1, children.length, true);
                return entryIndex;
            };
            liteEntry.child = split3();
            for (var _i = 0, _a = children
                .filter(function (it) { return liteEnts[it].entry.type === Reader_1.TypeEnum.DIRECTORY; }); _i < _a.length; _i++) {
                var subIndex = _a[_i];
                this.buildTree(subIndex);
            }
        }
    };
    return LiteBurner;
}());
/**
 * Burn CFBF file on the fly.
 *
 * CFBF = Compound File Binary Format
 *
 * @param entries The flattened (not tree) entries starting with `Root Entry`.
 * @returns The binary.
 */
function burn(entries) {
    return new Uint8Array(new LiteBurner(entries).array);
}

    },
    "msgreader/DataStream": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var iconv = require('iconv-lite');
/**
 * This DataStream is for internal use.
 */
var DataStream = /** @class */ (function () {
    /**
      DataStream reads scalars, arrays and structs of data from an ArrayBuffer.
      It's like a file-like DataView on steroids.
    
      @param arrayBuffer ArrayBuffer to read from.
      @param byteOffset Offset from arrayBuffer beginning for the DataStream.
      @param endianness {@link DataStream.BIG_ENDIAN} or {@link DataStream.LITTLE_ENDIAN} (the default).
      */
    function DataStream(arrayBuffer, byteOffset, endianness) {
        /**
          @internal
          */
        this._dynamicSize = true;
        /**
          Virtual byte length of the DataStream backing buffer.
          Updated to be max of original buffer size and last written size.
          If dynamicSize is false is set to buffer size.
      
          @internal
          */
        this._byteLength = 0;
        /**
          Seek position where {@link readStruct} ran into a problem.
          Useful for debugging struct parsing.
        
         */
        this.failurePosition = 0;
        this._byteOffset = byteOffset || 0;
        if (arrayBuffer instanceof ArrayBuffer) {
            this.buffer = arrayBuffer;
        }
        else if (arrayBuffer instanceof DataView) {
            this.dataView = arrayBuffer;
        }
        else if (arrayBuffer && arrayBuffer.buffer instanceof ArrayBuffer) {
            this._byteOffset += arrayBuffer.byteOffset;
            this._buffer = arrayBuffer.buffer;
            this._dataView = new DataView(this._buffer, this._byteOffset);
            this._byteLength = this._dataView.byteLength + this._byteOffset;
        }
        else {
            throw new Error("Unknown arrayBuffer");
        }
        this.position = 0;
        this.endianness = endianness == null ? DataStream.LITTLE_ENDIAN : endianness;
    }
    ;
    /**
      Saves the DataStream contents to the given filename.
      Uses Chrome's anchor download property to initiate download.
    
      @param filename Filename to save as.
      */
    DataStream.prototype.save = function (filename) {
        var blob = new Blob([this.buffer]);
        var URL = (window["webkitURL"] || window.URL);
        if (URL && URL.createObjectURL) {
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.setAttribute('href', url);
            a.setAttribute('download', filename);
            a.click();
            URL.revokeObjectURL(url);
        }
        else {
            throw ("DataStream.save: Can't create object URL.");
        }
    };
    ;
    Object.defineProperty(DataStream.prototype, "dynamicSize", {
        /**
         * Whether to extend DataStream buffer when trying to write beyond its size.
         * If set, the buffer is reallocated to twice its current size until the
         * requested write fits the buffer.
         */
        get: function () {
            return this._dynamicSize;
        },
        set: function (v) {
            if (!v) {
                this._trimAlloc();
            }
            this._dynamicSize = v;
        },
        enumerable: false,
        configurable: true
    });
    Object.defineProperty(DataStream.prototype, "byteLength", {
        /**
          Returns the byte length of the DataStream object.
          */
        get: function () {
            return this._byteLength - this._byteOffset;
        },
        enumerable: false,
        configurable: true
    });
    Object.defineProperty(DataStream.prototype, "buffer", {
        /**
          Set/get the backing ArrayBuffer of the DataStream object.
          The setter updates the DataView to point to the new buffer.
          */
        get: function () {
            this._trimAlloc();
            return this._buffer;
        },
        set: function (v) {
            this._buffer = v;
            this._dataView = new DataView(this._buffer, this._byteOffset);
            this._byteLength = this._buffer.byteLength;
        },
        enumerable: false,
        configurable: true
    });
    Object.defineProperty(DataStream.prototype, "byteOffset", {
        /**
          Set/get the byteOffset of the DataStream object.
          The setter updates the DataView to point to the new byteOffset.
          */
        get: function () {
            return this._byteOffset;
        },
        set: function (v) {
            this._byteOffset = v;
            this._dataView = new DataView(this._buffer, this._byteOffset);
            this._byteLength = this._buffer.byteLength;
        },
        enumerable: false,
        configurable: true
    });
    Object.defineProperty(DataStream.prototype, "dataView", {
        /**
          Set/get the backing DataView of the DataStream object.
          The setter updates the buffer and byteOffset to point to the DataView values.
          */
        get: function () {
            return this._dataView;
        },
        set: function (v) {
            this._byteOffset = v.byteOffset;
            this._buffer = v.buffer;
            this._dataView = new DataView(this._buffer, this._byteOffset);
            this._byteLength = this._byteOffset + v.byteLength;
        },
        enumerable: false,
        configurable: true
    });
    /**
      Internal function to resize the DataStream buffer when required.
      @param extra Number of bytes to add to the buffer allocation.
      */
    DataStream.prototype._realloc = function (extra) {
        if (!this._dynamicSize) {
            return;
        }
        var req = this._byteOffset + this.position + extra;
        var blen = this._buffer.byteLength;
        if (req <= blen) {
            if (req > this._byteLength) {
                this._byteLength = req;
            }
            return;
        }
        if (blen < 1) {
            blen = 1;
        }
        while (req > blen) {
            blen *= 2;
        }
        var buf = new ArrayBuffer(blen);
        var src = new Uint8Array(this._buffer);
        var dst = new Uint8Array(buf, 0, src.length);
        dst.set(src);
        this.buffer = buf;
        this._byteLength = req;
    };
    ;
    /**
      Internal function to trim the DataStream buffer when required.
      Used for stripping out the extra bytes from the backing buffer when
      the virtual byteLength is smaller than the buffer byteLength (happens after
      growing the buffer with writes and not filling the extra space completely).
    
      */
    DataStream.prototype._trimAlloc = function () {
        if (this._byteLength == this._buffer.byteLength) {
            return;
        }
        var buf = new ArrayBuffer(this._byteLength);
        var dst = new Uint8Array(buf);
        var src = new Uint8Array(this._buffer, 0, dst.length);
        dst.set(src);
        this.buffer = buf;
    };
    ;
    /**
      Sets the DataStream read/write position to given position.
      Clamps between 0 and DataStream length.
    
      @param pos Position to seek to.
      */
    DataStream.prototype.seek = function (pos) {
        var npos = Math.max(0, Math.min(this.byteLength, pos));
        this.position = (isNaN(npos) || !isFinite(npos)) ? 0 : npos;
    };
    ;
    /**
      Returns true if the DataStream seek pointer is at the end of buffer and
      there's no more data to read.
    
      @return True if the seek pointer is at the end of the buffer.
      */
    DataStream.prototype.isEof = function () {
        return (this.position >= this.byteLength);
    };
    ;
    /**
      Maps an Int32Array into the DataStream buffer, swizzling it to native
      endianness in-place. The current offset from the start of the buffer needs to
      be a multiple of element size, just like with typed array views.
    
      Nice for quickly reading in data. Warning: potentially modifies the buffer
      contents.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Int32Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapInt32Array = function (length, e) {
        this._realloc(length * 4);
        var arr = new Int32Array(this._buffer, this.byteOffset + this.position, length);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += length * 4;
        return arr;
    };
    ;
    /**
      Maps an Int16Array into the DataStream buffer, swizzling it to native
      endianness in-place. The current offset from the start of the buffer needs to
      be a multiple of element size, just like with typed array views.
    
      Nice for quickly reading in data. Warning: potentially modifies the buffer
      contents.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Int16Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapInt16Array = function (length, e) {
        this._realloc(length * 2);
        var arr = new Int16Array(this._buffer, this.byteOffset + this.position, length);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += length * 2;
        return arr;
    };
    ;
    /**
      Maps an Int8Array into the DataStream buffer.
    
      Nice for quickly reading in data.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Int8Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapInt8Array = function (length) {
        this._realloc(length * 1);
        var arr = new Int8Array(this._buffer, this.byteOffset + this.position, length);
        this.position += length * 1;
        return arr;
    };
    ;
    /**
      Maps a Uint32Array into the DataStream buffer, swizzling it to native
      endianness in-place. The current offset from the start of the buffer needs to
      be a multiple of element size, just like with typed array views.
    
      Nice for quickly reading in data. Warning: potentially modifies the buffer
      contents.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Uint32Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapUint32Array = function (length, e) {
        this._realloc(length * 4);
        var arr = new Uint32Array(this._buffer, this.byteOffset + this.position, length);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += length * 4;
        return arr;
    };
    ;
    /**
      Maps a Uint16Array into the DataStream buffer, swizzling it to native
      endianness in-place. The current offset from the start of the buffer needs to
      be a multiple of element size, just like with typed array views.
    
      Nice for quickly reading in data. Warning: potentially modifies the buffer
      contents.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Uint16Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapUint16Array = function (length, e) {
        this._realloc(length * 2);
        var arr = new Uint16Array(this._buffer, this.byteOffset + this.position, length);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += length * 2;
        return arr;
    };
    ;
    /**
      Maps a Uint8Array into the DataStream buffer.
    
      Nice for quickly reading in data.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Uint8Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapUint8Array = function (length) {
        this._realloc(length * 1);
        var arr = new Uint8Array(this._buffer, this.byteOffset + this.position, length);
        this.position += length * 1;
        return arr;
    };
    ;
    /**
      Maps a Float64Array into the DataStream buffer, swizzling it to native
      endianness in-place. The current offset from the start of the buffer needs to
      be a multiple of element size, just like with typed array views.
    
      Nice for quickly reading in data. Warning: potentially modifies the buffer
      contents.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Float64Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapFloat64Array = function (length, e) {
        this._realloc(length * 8);
        var arr = new Float64Array(this._buffer, this.byteOffset + this.position, length);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += length * 8;
        return arr;
    };
    ;
    /**
      Maps a Float32Array into the DataStream buffer, swizzling it to native
      endianness in-place. The current offset from the start of the buffer needs to
      be a multiple of element size, just like with typed array views.
    
      Nice for quickly reading in data. Warning: potentially modifies the buffer
      contents.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return Float32Array to the DataStream backing buffer.
      */
    DataStream.prototype.mapFloat32Array = function (length, e) {
        this._realloc(length * 4);
        var arr = new Float32Array(this._buffer, this.byteOffset + this.position, length);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += length * 4;
        return arr;
    };
    ;
    /**
      Reads an Int32Array of desired length and endianness from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Int32Array.
     */
    DataStream.prototype.readInt32Array = function (length, e) {
        length = length == null ? (this.byteLength - this.position) / 4 : length;
        var arr = new Int32Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
      Reads an Int16Array of desired length and endianness from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Int16Array.
     */
    DataStream.prototype.readInt16Array = function (length, e) {
        length = length == null ? (this.byteLength - this.position) / 2 : length;
        var arr = new Int16Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
      Reads an Int8Array of desired length from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Int8Array.
     */
    DataStream.prototype.readInt8Array = function (length) {
        length = length == null ? (this.byteLength - this.position) : length;
        var arr = new Int8Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
      Reads a Uint32Array of desired length and endianness from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Uint32Array.
     */
    DataStream.prototype.readUint32Array = function (length, e) {
        length = length == null ? (this.byteLength - this.position) / 4 : length;
        var arr = new Uint32Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
      Reads a Uint16Array of desired length and endianness from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Uint16Array.
     */
    DataStream.prototype.readUint16Array = function (length, e) {
        length = length == null ? (this.byteLength - this.position) / 2 : length;
        var arr = new Uint16Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
      Reads a Uint8Array of desired length from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Uint8Array.
     */
    DataStream.prototype.readUint8Array = function (length) {
        length = length == null ? (this.byteLength - this.position) : length;
        var arr = new Uint8Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
     * @internal
     */
    DataStream.prototype.readToUint8Array = function (length, arr, dstOffset) {
        length = length == null ? (this.byteLength - this.position) : length;
        DataStream.memcpy(arr.buffer, dstOffset, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        this.position += arr.byteLength;
    };
    ;
    /**
      Reads a Float64Array of desired length and endianness from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Float64Array.
     */
    DataStream.prototype.readFloat64Array = function (length, e) {
        length = length == null ? (this.byteLength - this.position) / 8 : length;
        var arr = new Float64Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
      Reads a Float32Array of desired length and endianness from the DataStream.
    
      @param length Number of elements to map.
      @param e Endianness of the data to read.
      @return The read Float32Array.
     */
    DataStream.prototype.readFloat32Array = function (length, e) {
        length = length == null ? (this.byteLength - this.position) / 4 : length;
        var arr = new Float32Array(length);
        DataStream.memcpy(arr.buffer, 0, this.buffer, this.byteOffset + this.position, length * arr.BYTES_PER_ELEMENT);
        DataStream.arrayToNative(arr, e == null ? this.endianness : e);
        this.position += arr.byteLength;
        return arr;
    };
    ;
    /**
      Writes an Int32Array of specified endianness to the DataStream.
    
      @param arr The array to write.
      @param e Endianness of the data to write.
     */
    DataStream.prototype.writeInt32Array = function (arr, e) {
        this._realloc(arr.length * 4);
        if (arr instanceof Int32Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapInt32Array(arr.length, e);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeInt32(arr[i], e);
            }
        }
    };
    ;
    /**
      Writes an Int16Array of specified endianness to the DataStream.
    
      @param arr The array to write.
      @param e Endianness of the data to write.
     */
    DataStream.prototype.writeInt16Array = function (arr, e) {
        this._realloc(arr.length * 2);
        if (arr instanceof Int16Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapInt16Array(arr.length, e);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeInt16(arr[i], e);
            }
        }
    };
    ;
    /**
      Writes an Int8Array to the DataStream.
    
      @param arr The array to write.
     */
    DataStream.prototype.writeInt8Array = function (arr) {
        this._realloc(arr.length * 1);
        if (arr instanceof Int8Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapInt8Array(arr.length);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeInt8(arr[i]);
            }
        }
    };
    ;
    /**
      Writes a Uint32Array of specified endianness to the DataStream.
    
      @param arr The array to write.
      @param e Endianness of the data to write.
     */
    DataStream.prototype.writeUint32Array = function (arr, e) {
        this._realloc(arr.length * 4);
        if (arr instanceof Uint32Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapUint32Array(arr.length, e);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeUint32(arr[i], e);
            }
        }
    };
    ;
    /**
      Writes a Uint16Array of specified endianness to the DataStream.
    
      @param arr The array to write.
      @param e Endianness of the data to write.
     */
    DataStream.prototype.writeUint16Array = function (arr, e) {
        this._realloc(arr.length * 2);
        if (arr instanceof Uint16Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapUint16Array(arr.length, e);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeUint16(arr[i], e);
            }
        }
    };
    ;
    /**
      Writes a Uint8Array to the DataStream.
    
      @param arr The array to write.
     */
    DataStream.prototype.writeUint8Array = function (arr) {
        this._realloc(arr.length * 1);
        if (arr instanceof Uint8Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapUint8Array(arr.length);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeUint8(arr[i]);
            }
        }
    };
    ;
    /**
      Writes a Float64Array of specified endianness to the DataStream.
    
      @param arr The array to write.
      @param e Endianness of the data to write.
     */
    DataStream.prototype.writeFloat64Array = function (arr, e) {
        this._realloc(arr.length * 8);
        if (arr instanceof Float64Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapFloat64Array(arr.length, e);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeFloat64(arr[i], e);
            }
        }
    };
    ;
    /**
      Writes a Float32Array of specified endianness to the DataStream.
    
      @param arr The array to write.
      @param e Endianness of the data to write.
     */
    DataStream.prototype.writeFloat32Array = function (arr, e) {
        this._realloc(arr.length * 4);
        if (arr instanceof Float32Array &&
            this.byteOffset + this.position % arr.BYTES_PER_ELEMENT == 0) {
            DataStream.memcpy(this._buffer, this.byteOffset + this.position, arr.buffer, 0, arr.byteLength);
            this.mapFloat32Array(arr.length, e);
        }
        else {
            for (var i = 0; i < arr.length; i++) {
                this.writeFloat32(arr[i], e);
            }
        }
    };
    ;
    /**
      Reads a 32-bit int from the DataStream with the desired endianness.
    
      @param e Endianness of the number.
      @return The read number.
     */
    DataStream.prototype.readInt32 = function (e) {
        var v = this._dataView.getInt32(this.position, e == null ? this.endianness : e);
        this.position += 4;
        return v;
    };
    ;
    /**
     Reads a 32-bit int from the DataStream with the offset.
    
     @param offset The offset.
     @return The read number.
     */
    DataStream.prototype.readInt = function (offset) {
        this.seek(offset);
        return this.readInt32();
    };
    ;
    /**
      Reads a 16-bit int from the DataStream with the desired endianness.
    
      @param e Endianness of the number.
      @return The read number.
     */
    DataStream.prototype.readInt16 = function (e) {
        var v = this._dataView.getInt16(this.position, e == null ? this.endianness : e);
        this.position += 2;
        return v;
    };
    ;
    /**
     Reads a 16-bit int from the DataStream with the offset
    
     @param offset The offset.
     @return The read number.
     */
    DataStream.prototype.readShort = function (offset) {
        this.seek(offset);
        return this.readInt16();
    };
    ;
    /**
      Reads an 8-bit int from the DataStream.
    
      @return The read number.
     */
    DataStream.prototype.readInt8 = function () {
        var v = this._dataView.getInt8(this.position);
        this.position += 1;
        return v;
    };
    ;
    /**
     Reads an 8-bit int from the DataStream with the offset.
    
     @param offset The offset.
     @return The read number.
     */
    DataStream.prototype.readByte = function (offset) {
        this.seek(offset);
        return this.readInt8();
    };
    ;
    /**
      Reads a 32-bit unsigned int from the DataStream with the desired endianness.
    
      @param e Endianness of the number.
      @return The read number.
     */
    DataStream.prototype.readUint32 = function (e) {
        var v = this._dataView.getUint32(this.position, e == null ? this.endianness : e);
        this.position += 4;
        return v;
    };
    ;
    /**
      Reads a 16-bit unsigned int from the DataStream with the desired endianness.
    
      @param e Endianness of the number.
      @return The read number.
     */
    DataStream.prototype.readUint16 = function (e) {
        var v = this._dataView.getUint16(this.position, e == null ? this.endianness : e);
        this.position += 2;
        return v;
    };
    ;
    /**
      Reads an 8-bit unsigned int from the DataStream.
    
      @return The read number.
     */
    DataStream.prototype.readUint8 = function () {
        var v = this._dataView.getUint8(this.position);
        this.position += 1;
        return v;
    };
    ;
    /**
      Reads a 32-bit float from the DataStream with the desired endianness.
    
      @param e Endianness of the number.
      @return The read number.
     */
    DataStream.prototype.readFloat32 = function (e) {
        var v = this._dataView.getFloat32(this.position, e == null ? this.endianness : e);
        this.position += 4;
        return v;
    };
    ;
    /**
      Reads a 64-bit float from the DataStream with the desired endianness.
    
      @param e Endianness of the number.
      @return The read number.
     */
    DataStream.prototype.readFloat64 = function (e) {
        var v = this._dataView.getFloat64(this.position, e == null ? this.endianness : e);
        this.position += 8;
        return v;
    };
    ;
    /**
      Writes a 32-bit int to the DataStream with the desired endianness.
    
      @param v Number to write.
      @param e Endianness of the number.
     */
    DataStream.prototype.writeInt32 = function (v, e) {
        this._realloc(4);
        this._dataView.setInt32(this.position, v, e == null ? this.endianness : e);
        this.position += 4;
    };
    ;
    /**
      Writes a 16-bit int to the DataStream with the desired endianness.
    
      @param v Number to write.
      @param e Endianness of the number.
     */
    DataStream.prototype.writeInt16 = function (v, e) {
        this._realloc(2);
        this._dataView.setInt16(this.position, v, e == null ? this.endianness : e);
        this.position += 2;
    };
    ;
    /**
      Writes an 8-bit int to the DataStream.
    
      @param v Number to write.
     */
    DataStream.prototype.writeInt8 = function (v) {
        this._realloc(1);
        this._dataView.setInt8(this.position, v);
        this.position += 1;
    };
    ;
    /**
      Writes a 32-bit unsigned int to the DataStream with the desired endianness.
    
      @param v Number to write.
      @param e Endianness of the number.
     */
    DataStream.prototype.writeUint32 = function (v, e) {
        this._realloc(4);
        this._dataView.setUint32(this.position, v, e == null ? this.endianness : e);
        this.position += 4;
    };
    ;
    /**
      Writes a 16-bit unsigned int to the DataStream with the desired endianness.
    
      @param v Number to write.
      @param e Endianness of the number.
     */
    DataStream.prototype.writeUint16 = function (v, e) {
        this._realloc(2);
        this._dataView.setUint16(this.position, v, e == null ? this.endianness : e);
        this.position += 2;
    };
    ;
    /**
      Writes an 8-bit unsigned  int to the DataStream.
    
      @param v Number to write.
     */
    DataStream.prototype.writeUint8 = function (v) {
        this._realloc(1);
        this._dataView.setUint8(this.position, v);
        this.position += 1;
    };
    ;
    /**
      Writes a 32-bit float to the DataStream with the desired endianness.
    
      @param v Number to write.
      @param e Endianness of the number.
     */
    DataStream.prototype.writeFloat32 = function (v, e) {
        this._realloc(4);
        this._dataView.setFloat32(this.position, v, e == null ? this.endianness : e);
        this.position += 4;
    };
    ;
    /**
      Writes a 64-bit float to the DataStream with the desired endianness.
    
      @param v Number to write.
      @param e Endianness of the number.
     */
    DataStream.prototype.writeFloat64 = function (v, e) {
        this._realloc(8);
        this._dataView.setFloat64(this.position, v, e == null ? this.endianness : e);
        this.position += 8;
    };
    ;
    /**
      Copies byteLength bytes from the src buffer at srcOffset to the
      dst buffer at dstOffset.
    
      @param dst Destination ArrayBuffer to write to.
      @param dstOffset Offset to the destination ArrayBuffer.
      @param src Source ArrayBuffer to read from.
      @param srcOffset Offset to the source ArrayBuffer.
      @param byteLength Number of bytes to copy.
     */
    DataStream.memcpy = function (dst, dstOffset, src, srcOffset, byteLength) {
        var dstU8 = new Uint8Array(dst, dstOffset, byteLength);
        var srcU8 = new Uint8Array(src, srcOffset, byteLength);
        dstU8.set(srcU8);
    };
    ;
    /**
      Converts array to native endianness in-place.
    
      @param array Typed array to convert.
      @param arrayIsLittleEndian True if the data in the array is
                                           little-endian. Set false for big-endian.
      @return The converted typed array.
     */
    DataStream.arrayToNative = function (array, arrayIsLittleEndian) {
        if (arrayIsLittleEndian == this.endianness) {
            return array;
        }
        else {
            return this.flipArrayEndianness(array);
        }
    };
    ;
    /**
      Converts native endianness array to desired endianness in-place.
    
      @param array Typed array to convert.
      @param littleEndian True if the converted array should be
                                    little-endian. Set false for big-endian.
      @return The converted typed array.
     */
    DataStream.nativeToEndian = function (array, littleEndian) {
        if (this.endianness == littleEndian) {
            return array;
        }
        else {
            return this.flipArrayEndianness(array);
        }
    };
    ;
    /**
      Flips typed array endianness in-place.
    
      @param array Typed array to flip.
      @return The converted typed array.
     */
    DataStream.flipArrayEndianness = function (array) {
        var u8 = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
        for (var i = 0; i < array.byteLength; i += array.BYTES_PER_ELEMENT) {
            for (var j = i + array.BYTES_PER_ELEMENT - 1, k = i; j > k; j--, k++) {
                var tmp = u8[k];
                u8[k] = u8[j];
                u8[j] = tmp;
            }
        }
        return array;
    };
    ;
    /**
      Creates an array from an array of character codes.
      Uses String.fromCharCode on the character codes and concats the results into a string.
    
      @param array Array of character codes.
      @return String created from the character codes.
    **/
    DataStream.createStringFromArray = function (array) {
        var str = "";
        for (var i = 0; i < array.length; i++) {
            str += String.fromCharCode(array[i]);
        }
        return str;
    };
    ;
    /**
      Reads a struct of data from the DataStream. The struct is defined as
      a flat array of [name, type]-pairs. See the example below:
    
      ds.readStruct([
        'headerTag', 'uint32', // Uint32 in DataStream endianness.
        'headerTag2', 'uint32be', // Big-endian Uint32.
        'headerTag3', 'uint32le', // Little-endian Uint32.
        'array', ['[]', 'uint32', 16], // Uint32Array of length 16.
        'array2Length', 'uint32',
        'array2', ['[]', 'uint32', 'array2Length'] // Uint32Array of length array2Length
      ]);
    
      The possible values for the type are as follows:
    
      // Number types
    
      // Unsuffixed number types use DataStream endianness.
      // To explicitly specify endianness, suffix the type with
      // 'le' for little-endian or 'be' for big-endian,
      // e.g. 'int32be' for big-endian int32.
    
      'uint8' -- 8-bit unsigned int
      'uint16' -- 16-bit unsigned int
      'uint32' -- 32-bit unsigned int
      'int8' -- 8-bit int
      'int16' -- 16-bit int
      'int32' -- 32-bit int
      'float32' -- 32-bit float
      'float64' -- 64-bit float
    
      // String types
      'cstring' -- ASCII string terminated by a zero byte.
      'string:N' -- ASCII string of length N, where N is a literal integer.
      'string:variableName' -- ASCII string of length $variableName,
        where 'variableName' is a previously parsed number in the current struct.
      'string,CHARSET:N' -- String of byteLength N encoded with given CHARSET.
      'u16string:N' -- UCS-2 string of length N in DataStream endianness.
      'u16stringle:N' -- UCS-2 string of length N in little-endian.
      'u16stringbe:N' -- UCS-2 string of length N in big-endian.
    
      // Complex types
      [name, type, name_2, type_2, ..., name_N, type_N] -- Struct
      function(dataStream, struct) {} -- Callback function to read and return data.
      {get: function(dataStream, struct) {},
       set: function(dataStream, struct) {}}
      -- Getter/setter functions to read and return data, handy for using the same
         struct definition for reading and writing structs.
      ['[]', type, length] -- Array of given type and length. The length can be either
                            a number, a string that references a previously-read
                            field, or a callback function(struct, dataStream, type){}.
                            If length is '*', reads in as many elements as it can.
    
      @param structDefinition Struct definition object.
      @return The read struct. Null if failed to read struct.
     */
    DataStream.prototype.readStruct = function (structDefinition) {
        var struct = {}, t, v, n;
        var p = this.position;
        for (var i = 0; i < structDefinition.length; i += 2) {
            t = structDefinition[i + 1];
            v = this.readType(t, struct);
            if (v == null) {
                if (this.failurePosition == 0) {
                    this.failurePosition = this.position;
                }
                this.position = p;
                return null;
            }
            struct[structDefinition[i]] = v;
        }
        return struct;
    };
    ;
    /**
      Read UCS-2 string of desired length and endianness from the DataStream.
    
      @param length The length of the string to read.
      @param endianness The endianness of the string data in the DataStream.
      @return The read string.
     */
    DataStream.prototype.readUCS2String = function (length, endianness) {
        return DataStream.createStringFromArray(this.readUint16Array(length, endianness));
    };
    ;
    /**
     Read UCS-2 string of desired length and offset from the DataStream.
    
     @param offset The offset.
     @param length The length of the string to read.
     @return The read string.
     */
    DataStream.prototype.readStringAt = function (offset, length) {
        this.seek(offset);
        return this.readUCS2String(length);
    };
    ;
    /**
      Write a UCS-2 string of desired endianness to the DataStream. The
      lengthOverride argument lets you define the number of characters to write.
      If the string is shorter than lengthOverride, the extra space is padded with
      zeroes.
    
      @param str The string to write.
      @param endianness The endianness to use for the written string data.
      @param lengthOverride The number of characters to write.
     */
    DataStream.prototype.writeUCS2String = function (str, endianness, lengthOverride) {
        if (lengthOverride == null) {
            lengthOverride = str.length;
        }
        for (var i = 0; i < str.length && i < lengthOverride; i++) {
            this.writeUint16(str.charCodeAt(i), endianness);
        }
        for (; i < lengthOverride; i++) {
            this.writeUint16(0, endianness);
        }
    };
    ;
    /**
      Read a string of desired length and encoding from the DataStream.
    
      @param length The length of the string to read in bytes.
      @param encoding The encoding of the string data in the DataStream.
                                Defaults to ASCII.
      @return The read string.
     */
    DataStream.prototype.readString = function (length, encoding) {
        if (encoding == null || encoding == "ASCII") {
            return DataStream.createStringFromArray(this.mapUint8Array(length == null ? this.byteLength - this.position : length));
        }
        else {
            return iconv.decode(this.mapUint8Array(length), encoding);
        }
    };
    ;
    /**
      Writes a string of desired length and encoding to the DataStream.
    
      @param s The string to write.
      @param encoding The encoding for the written string data.
                                Defaults to ASCII.
      @param length The number of characters to write.
     */
    DataStream.prototype.writeString = function (s, encoding, length) {
        if (encoding == null || encoding == "ASCII") {
            if (length != null) {
                var i = 0;
                var len = Math.min(s.length, length);
                for (i = 0; i < len; i++) {
                    this.writeUint8(s.charCodeAt(i));
                }
                for (; i < length; i++) {
                    this.writeUint8(0);
                }
            }
            else {
                for (var i = 0; i < s.length; i++) {
                    this.writeUint8(s.charCodeAt(i));
                }
            }
        }
        else {
            this.writeUint8Array(iconv.encode(s.substring(0, length), encoding));
        }
    };
    ;
    /**
      Read null-terminated string of desired length from the DataStream. Truncates
      the returned string so that the null byte is not a part of it.
    
      @param length The length of the string to read.
      @return The read string.
     */
    DataStream.prototype.readCString = function (length) {
        var blen = this.byteLength - this.position;
        var u8 = new Uint8Array(this._buffer, this._byteOffset + this.position);
        var len = blen;
        if (length != null) {
            len = Math.min(length, blen);
        }
        for (var i = 0; i < len && u8[i] != 0; i++)
            ; // find first zero byte
        var s = DataStream.createStringFromArray(this.mapUint8Array(i));
        if (length != null) {
            this.position += len - i;
        }
        else if (i != blen) {
            this.position += 1; // trailing zero if not at end of buffer
        }
        return s;
    };
    ;
    /**
      Writes a null-terminated string to DataStream and zero-pads it to length
      bytes. If length is not given, writes the string followed by a zero.
      If string is longer than length, the written part of the string does not have
      a trailing zero.
    
      @param s The string to write.
      @param length The number of characters to write.
     */
    DataStream.prototype.writeCString = function (s, length) {
        if (length != null) {
            var i = 0;
            var len = Math.min(s.length, length);
            for (i = 0; i < len; i++) {
                this.writeUint8(s.charCodeAt(i));
            }
            for (; i < length; i++) {
                this.writeUint8(0);
            }
        }
        else {
            for (var i = 0; i < s.length; i++) {
                this.writeUint8(s.charCodeAt(i));
            }
            this.writeUint8(0);
        }
    };
    ;
    /**
      Reads an object of type t from the DataStream, passing struct as the thus-far
      read struct to possible callbacks that refer to it. Used by readStruct for
      reading in the values, so the type is one of the readStruct types.
    
      @param t Type of the object to read.
      @param struct Struct to refer to when resolving length references
                              and for calling callbacks.
      @return Returns the object on successful read, null on unsuccessful.
     */
    DataStream.prototype.readType = function (t, struct) {
        if (typeof t == "function") {
            return t(this, struct);
        }
        else if (typeof t == "object" && !(t instanceof Array)) {
            return t.get(this, struct);
        }
        else if (t instanceof Array && t.length != 3) {
            return this.readStruct(t);
        }
        var v = null;
        var lengthOverride = null;
        var charset = "ASCII";
        var pos = this.position;
        var len;
        if (typeof t == 'string' && /:/.test(t)) {
            var tp = t.split(":");
            t = tp[0];
            len = tp[1];
            // allow length to be previously parsed variable
            // e.g. 'string:fieldLength', if `fieldLength` has
            // been parsed previously.
            if (struct[len] != null) {
                lengthOverride = parseInt(struct[len]);
            }
            else {
                // assume literal integer e.g., 'string:4'
                lengthOverride = parseInt(tp[1]);
            }
        }
        if (typeof t == 'string' && /,/.test(t)) {
            var tp = t.split(",");
            t = tp[0];
            charset = parseInt(tp[1]).toString();
        }
        switch (t) {
            case 'uint8':
                v = this.readUint8();
                break;
            case 'int8':
                v = this.readInt8();
                break;
            case 'uint16':
                v = this.readUint16(this.endianness);
                break;
            case 'int16':
                v = this.readInt16(this.endianness);
                break;
            case 'uint32':
                v = this.readUint32(this.endianness);
                break;
            case 'int32':
                v = this.readInt32(this.endianness);
                break;
            case 'float32':
                v = this.readFloat32(this.endianness);
                break;
            case 'float64':
                v = this.readFloat64(this.endianness);
                break;
            case 'uint16be':
                v = this.readUint16(DataStream.BIG_ENDIAN);
                break;
            case 'int16be':
                v = this.readInt16(DataStream.BIG_ENDIAN);
                break;
            case 'uint32be':
                v = this.readUint32(DataStream.BIG_ENDIAN);
                break;
            case 'int32be':
                v = this.readInt32(DataStream.BIG_ENDIAN);
                break;
            case 'float32be':
                v = this.readFloat32(DataStream.BIG_ENDIAN);
                break;
            case 'float64be':
                v = this.readFloat64(DataStream.BIG_ENDIAN);
                break;
            case 'uint16le':
                v = this.readUint16(DataStream.LITTLE_ENDIAN);
                break;
            case 'int16le':
                v = this.readInt16(DataStream.LITTLE_ENDIAN);
                break;
            case 'uint32le':
                v = this.readUint32(DataStream.LITTLE_ENDIAN);
                break;
            case 'int32le':
                v = this.readInt32(DataStream.LITTLE_ENDIAN);
                break;
            case 'float32le':
                v = this.readFloat32(DataStream.LITTLE_ENDIAN);
                break;
            case 'float64le':
                v = this.readFloat64(DataStream.LITTLE_ENDIAN);
                break;
            case 'cstring':
                v = this.readCString(lengthOverride);
                break;
            case 'string':
                v = this.readString(lengthOverride, charset);
                break;
            case 'u16string':
                v = this.readUCS2String(lengthOverride, this.endianness);
                break;
            case 'u16stringle':
                v = this.readUCS2String(lengthOverride, DataStream.LITTLE_ENDIAN);
                break;
            case 'u16stringbe':
                v = this.readUCS2String(lengthOverride, DataStream.BIG_ENDIAN);
                break;
            default:
                if (t.length == 3) {
                    var ta = t[1];
                    var len = t[2];
                    var length = 0;
                    if (typeof len == 'function') {
                        length = len(struct, this, t);
                    }
                    else if (typeof len == 'string' && struct[len] != null) {
                        length = parseInt(struct[len]);
                    }
                    else {
                        length = parseInt(len);
                    }
                    if (typeof ta == "string") {
                        var tap = ta.replace(/(le|be)$/, '');
                        var endianness = null;
                        if (/le$/.test(ta)) {
                            endianness = DataStream.LITTLE_ENDIAN;
                        }
                        else if (/be$/.test(ta)) {
                            endianness = DataStream.BIG_ENDIAN;
                        }
                        if (len == '*') {
                            length = null;
                        }
                        switch (tap) {
                            case 'uint8':
                                v = this.readUint8Array(length);
                                break;
                            case 'uint16':
                                v = this.readUint16Array(length, endianness);
                                break;
                            case 'uint32':
                                v = this.readUint32Array(length, endianness);
                                break;
                            case 'int8':
                                v = this.readInt8Array(length);
                                break;
                            case 'int16':
                                v = this.readInt16Array(length, endianness);
                                break;
                            case 'int32':
                                v = this.readInt32Array(length, endianness);
                                break;
                            case 'float32':
                                v = this.readFloat32Array(length, endianness);
                                break;
                            case 'float64':
                                v = this.readFloat64Array(length, endianness);
                                break;
                            case 'cstring':
                            case 'utf16string':
                            case 'string':
                                if (length == null) {
                                    v = [];
                                    while (!this.isEof()) {
                                        var u = this.readType(ta, struct);
                                        if (u == null)
                                            break;
                                        v.push(u);
                                    }
                                }
                                else {
                                    v = new Array(length);
                                    for (var i = 0; i < length; i++) {
                                        v[i] = this.readType(ta, struct);
                                    }
                                }
                                break;
                        }
                    }
                    else {
                        if (len == '*') {
                            v = [];
                            this.buffer;
                            while (true) {
                                var p = this.position;
                                try {
                                    var o = this.readType(ta, struct);
                                    if (o == null) {
                                        this.position = p;
                                        break;
                                    }
                                    v.push(o);
                                }
                                catch (e) {
                                    this.position = p;
                                    break;
                                }
                            }
                        }
                        else {
                            v = new Array(length);
                            for (var i = 0; i < length; i++) {
                                var u = this.readType(ta, struct);
                                if (u == null)
                                    return null;
                                v[i] = u;
                            }
                        }
                    }
                    break;
                }
        }
        if (lengthOverride != null) {
            this.position = pos + lengthOverride;
        }
        return v;
    };
    ;
    /**
      Writes a struct to the DataStream. Takes a structDefinition that gives the
      types and a struct object that gives the values. Refer to readStruct for the
      structure of structDefinition.
    
      @param structDefinition Type definition of the struct.
      @param struct The struct data object.
      */
    DataStream.prototype.writeStruct = function (structDefinition, struct) {
        for (var i = 0; i < structDefinition.length; i += 2) {
            var t = structDefinition[i + 1];
            this.writeType(t, struct[structDefinition[i]], struct);
        }
    };
    ;
    /**
      Writes object v of type t to the DataStream.
    
      @param t Type of data to write.
      @param v Value of data to write.
      @param struct Struct to pass to write callback functions.
      */
    DataStream.prototype.writeType = function (t, v, struct) {
        if (typeof t == "function") {
            return t(this, v);
        }
        else if (typeof t == "object" && !(t instanceof Array)) {
            return t.set(this, v, struct);
        }
        var lengthOverride = null;
        var charset = "ASCII";
        var pos = this.position;
        if (typeof (t) == 'string' && /:/.test(t)) {
            var tp = t.split(":");
            t = tp[0];
            lengthOverride = parseInt(tp[1]);
        }
        if (typeof t == 'string' && /,/.test(t)) {
            var tp = t.split(",");
            t = tp[0];
            charset = parseInt(tp[1]).toString();
        }
        switch (t) {
            case 'uint8':
                this.writeUint8(v);
                break;
            case 'int8':
                this.writeInt8(v);
                break;
            case 'uint16':
                this.writeUint16(v, this.endianness);
                break;
            case 'int16':
                this.writeInt16(v, this.endianness);
                break;
            case 'uint32':
                this.writeUint32(v, this.endianness);
                break;
            case 'int32':
                this.writeInt32(v, this.endianness);
                break;
            case 'float32':
                this.writeFloat32(v, this.endianness);
                break;
            case 'float64':
                this.writeFloat64(v, this.endianness);
                break;
            case 'uint16be':
                this.writeUint16(v, DataStream.BIG_ENDIAN);
                break;
            case 'int16be':
                this.writeInt16(v, DataStream.BIG_ENDIAN);
                break;
            case 'uint32be':
                this.writeUint32(v, DataStream.BIG_ENDIAN);
                break;
            case 'int32be':
                this.writeInt32(v, DataStream.BIG_ENDIAN);
                break;
            case 'float32be':
                this.writeFloat32(v, DataStream.BIG_ENDIAN);
                break;
            case 'float64be':
                this.writeFloat64(v, DataStream.BIG_ENDIAN);
                break;
            case 'uint16le':
                this.writeUint16(v, DataStream.LITTLE_ENDIAN);
                break;
            case 'int16le':
                this.writeInt16(v, DataStream.LITTLE_ENDIAN);
                break;
            case 'uint32le':
                this.writeUint32(v, DataStream.LITTLE_ENDIAN);
                break;
            case 'int32le':
                this.writeInt32(v, DataStream.LITTLE_ENDIAN);
                break;
            case 'float32le':
                this.writeFloat32(v, DataStream.LITTLE_ENDIAN);
                break;
            case 'float64le':
                this.writeFloat64(v, DataStream.LITTLE_ENDIAN);
                break;
            case 'cstring':
                this.writeCString(v, lengthOverride);
                break;
            case 'string':
                this.writeString(v, charset, lengthOverride);
                break;
            case 'u16string':
                this.writeUCS2String(v, this.endianness, lengthOverride);
                break;
            case 'u16stringle':
                this.writeUCS2String(v, DataStream.LITTLE_ENDIAN, lengthOverride);
                break;
            case 'u16stringbe':
                this.writeUCS2String(v, DataStream.BIG_ENDIAN, lengthOverride);
                break;
            default:
                if (t.length == 3) {
                    var ta = t[1];
                    for (var i = 0; i < v.length; i++) {
                        this.writeType(ta, v[i], t[2]);
                    }
                    break;
                }
                else {
                    this.writeStruct(t, v);
                    break;
                }
        }
        if (lengthOverride != null) {
            this.position = pos;
            this._realloc(lengthOverride);
            this.position = pos + lengthOverride;
        }
    };
    ;
    /**
      Big-endian const to use as default endianness.
      */
    DataStream.BIG_ENDIAN = false;
    /**
      Little-endian const to use as default endianness.
      */
    DataStream.LITTLE_ENDIAN = true;
    /**
      Native endianness. Either DataStream.BIG_ENDIAN or DataStream.LITTLE_ENDIAN
      depending on the platform endianness.
    
     */
    DataStream.endianness = new Int8Array(new Int16Array([1]).buffer)[0] > 0;
    return DataStream;
}());
exports.default = DataStream;
/* Fix for Opera 12 not defining BYTES_PER_ELEMENT in typed array prototypes. */
if (Uint8Array.prototype.BYTES_PER_ELEMENT === undefined) {
    Object.defineProperties(Uint8Array.prototype, { BYTES_PER_ELEMENT: { value: Uint8Array.BYTES_PER_ELEMENT } });
    Object.defineProperties(Int8Array.prototype, { BYTES_PER_ELEMENT: { value: Int8Array.BYTES_PER_ELEMENT } });
    Object.defineProperties(Uint8ClampedArray.prototype, { BYTES_PER_ELEMENT: { value: Uint8ClampedArray.BYTES_PER_ELEMENT } });
    Object.defineProperties(Uint16Array.prototype, { BYTES_PER_ELEMENT: { value: Uint16Array.BYTES_PER_ELEMENT } });
    Object.defineProperties(Int16Array.prototype, { BYTES_PER_ELEMENT: { value: Int16Array.BYTES_PER_ELEMENT } });
    Object.defineProperties(Uint32Array.prototype, { BYTES_PER_ELEMENT: { value: Uint32Array.BYTES_PER_ELEMENT } });
    Object.defineProperties(Int32Array.prototype, { BYTES_PER_ELEMENT: { value: Int32Array.BYTES_PER_ELEMENT } });
    Object.defineProperties(Float64Array.prototype, { BYTES_PER_ELEMENT: { value: Float64Array.BYTES_PER_ELEMENT } });
}

    },
    "msgreader/Defs": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProps = getProps;
exports.getTypeNames = getTypeNames;
exports.getLcidToAnsiCodePages = getLcidToAnsiCodePages;
/**
 * Obtain a copy of list of some known property tags.
 *
 * e.g.
 *
 * ```
 * [
 *  ...,
 *  {
 *   "area": "General Message Properties",
 *   "key": "0037001F",
 *   "name": "PidTagSubject"
 *  },
 *  ...
 * ]
 * ```
 *
 */
function getProps() {
    return [
        {
            "area": "Access Control Properties",
            "key": "0FF40003",
            "name": "PidTagAccess"
        },
        {
            "area": "Access Control Properties",
            "key": "3FE00102",
            "name": "PidTagAccessControlListData"
        },
        {
            "area": "Access Control Properties",
            "key": "0FF70003",
            "name": "PidTagAccessLevel"
        },
        {
            "area": "Address Book",
            "key": "3A00001F",
            "name": "PidTagAccount"
        },
        {
            "area": "Outlook Application",
            "key": "36D81102",
            "name": "PidTagAdditionalRenEntryIds"
        },
        {
            "area": "Outlook Application",
            "key": "36D90102",
            "name": "PidTagAdditionalRenEntryIdsEx"
        },
        {
            "area": "Address Book",
            "key": "8CD8000D",
            "name": "PidTagAddressBookAuthorizedSenders"
        },
        {
            "area": "Address Book",
            "key": "FFFD0003",
            "name": "PidTagAddressBookContainerId"
        },
        {
            "area": "Address Book",
            "key": "806A0003",
            "name": "PidTagAddressBookDeliveryContentLength"
        },
        {
            "area": "Address Book",
            "key": "39FF001F",
            "name": "PidTagAddressBookDisplayNamePrintable"
        },
        {
            "area": "Address Book",
            "key": "8C930003",
            "name": "PidTagAddressBookDisplayTypeExtended"
        },
        {
            "area": "Address Book",
            "key": "8CE30003",
            "name": "PidTagAddressBookDistributionListExternalMemberCount"
        },
        {
            "area": "Address Book",
            "key": "8CE20003",
            "name": "PidTagAddressBookDistributionListMemberCount"
        },
        {
            "area": "Address Book",
            "key": "8073000D",
            "name": "PidTagAddressBookDistributionListMemberSubmitAccepted"
        },
        {
            "area": "Address Book",
            "key": "8CDA000D",
            "name": "PidTagAddressBookDistributionListMemberSubmitRejected"
        },
        {
            "area": "Address book",
            "key": "8CDB000D",
            "name": "PidTagAddressBookDistributionListRejectMessagesFromDLMembers"
        },
        {
            "area": "Address Book",
            "key": "663B0102",
            "name": "PidTagAddressBookEntryId"
        },
        {
            "area": "Address Book",
            "key": "802D001F",
            "name": "PidTagAddressBookExtensionAttribute1"
        },
        {
            "area": "Address Book",
            "key": "8036001F",
            "name": "PidTagAddressBookExtensionAttribute10"
        },
        {
            "area": "Address Book",
            "key": "8C57001F",
            "name": "PidTagAddressBookExtensionAttribute11"
        },
        {
            "area": "Address Book",
            "key": "8C58001F",
            "name": "PidTagAddressBookExtensionAttribute12"
        },
        {
            "area": "Address Book",
            "key": "8C59001F",
            "name": "PidTagAddressBookExtensionAttribute13"
        },
        {
            "area": "Address Book",
            "key": "8C60001F",
            "name": "PidTagAddressBookExtensionAttribute14"
        },
        {
            "area": "Address Book",
            "key": "8C61001F",
            "name": "PidTagAddressBookExtensionAttribute15"
        },
        {
            "area": "Address Book",
            "key": "802E001F",
            "name": "PidTagAddressBookExtensionAttribute2"
        },
        {
            "area": "Address Book",
            "key": "802F001F",
            "name": "PidTagAddressBookExtensionAttribute3"
        },
        {
            "area": "Address Book",
            "key": "8030001F",
            "name": "PidTagAddressBookExtensionAttribute4"
        },
        {
            "area": "Address Book",
            "key": "8031001F",
            "name": "PidTagAddressBookExtensionAttribute5"
        },
        {
            "area": "Address Book",
            "key": "8032001F",
            "name": "PidTagAddressBookExtensionAttribute6"
        },
        {
            "area": "Address Book",
            "key": "8033001F",
            "name": "PidTagAddressBookExtensionAttribute7"
        },
        {
            "area": "Address Book",
            "key": "8034001F",
            "name": "PidTagAddressBookExtensionAttribute8"
        },
        {
            "area": "Address Book",
            "key": "8035001F",
            "name": "PidTagAddressBookExtensionAttribute9"
        },
        {
            "area": "Address Book",
            "key": "8004001F",
            "name": "PidTagAddressBookFolderPathname"
        },
        {
            "area": "Address Book",
            "key": "8C9A000D",
            "name": "PidTagAddressBookHierarchicalChildDepartments"
        },
        {
            "area": "Address Book",
            "key": "8C97000D",
            "name": "PidTagAddressBookHierarchicalDepartmentMembers"
        },
        {
            "area": "Address Book",
            "key": "8CDD000B",
            "name": "PidTagAddressBookHierarchicalIsHierarchicalGroup"
        },
        {
            "area": "Address Book",
            "key": "8C99000D",
            "name": "PidTagAddressBookHierarchicalParentDepartment"
        },
        {
            "area": "Address Book",
            "key": "8C98001E",
            "name": "PidTagAddressBookHierarchicalRootDepartment"
        },
        {
            "area": "Address Book",
            "key": "8C94000D",
            "name": "PidTagAddressBookHierarchicalShowInDepartments"
        },
        {
            "area": "Address Book",
            "key": "8006001E",
            "name": "PidTagAddressBookHomeMessageDatabase"
        },
        {
            "area": "Address Book",
            "key": "8006000D",
            "name": "PidTagAddressBookHomeMessageDatabase"
        },
        {
            "area": "Address Book",
            "key": "FFFB000B",
            "name": "PidTagAddressBookIsMaster"
        },
        {
            "area": "Address Book",
            "key": "8008001E",
            "name": "PidTagAddressBookIsMemberOfDistributionList"
        },
        {
            "area": "Address Book",
            "key": "8008000D",
            "name": "PidTagAddressBookIsMemberOfDistributionList"
        },
        {
            "area": "Address Book",
            "key": "6704000D",
            "name": "PidTagAddressBookManageDistributionList"
        },
        {
            "area": "Address Book",
            "key": "8005000D",
            "name": "PidTagAddressBookManager"
        },
        {
            "area": "Address Book",
            "key": "8005001F",
            "name": "PidTagAddressBookManagerDistinguishedName"
        },
        {
            "area": "Address Book",
            "key": "8009000D",
            "name": "PidTagAddressBookMember"
        },
        {
            "area": "ProviderDefinedNonTransmittable",
            "key": "674F0014",
            "name": "PidTagAddressBookMessageId"
        },
        {
            "area": "Address Book",
            "key": "8CB5000B",
            "name": "PidTagAddressBookModerationEnabled"
        },
        {
            "area": "Address Book",
            "key": "8170101F",
            "name": "PidTagAddressBookNetworkAddress"
        },
        {
            "area": "Address Book",
            "key": "803C001F",
            "name": "PidTagAddressBookObjectDistinguishedName"
        },
        {
            "area": "Address Book",
            "key": "8C6D0102",
            "name": "PidTagAddressBookObjectGuid"
        },
        {
            "area": "Address Book",
            "key": "8CA8001F",
            "name": "PidTagAddressBookOrganizationalUnitRootDistinguishedName"
        },
        {
            "area": "Address Book",
            "key": "800C000D",
            "name": "PidTagAddressBookOwner"
        },
        {
            "area": "Address Book",
            "key": "8024000D",
            "name": "PidTagAddressBookOwnerBackLink"
        },
        {
            "area": "Address Book",
            "key": "FFFC0102",
            "name": "PidTagAddressBookParentEntryId"
        },
        {
            "area": "Address Book",
            "key": "8C91001F",
            "name": "PidTagAddressBookPhoneticCompanyName"
        },
        {
            "area": "Address Book",
            "key": "8C90001F",
            "name": "PidTagAddressBookPhoneticDepartmentName"
        },
        {
            "area": "Address Book",
            "key": "8C92001F",
            "name": "PidTagAddressBookPhoneticDisplayName"
        },
        {
            "area": "Address Book",
            "key": "8C8E001F",
            "name": "PidTagAddressBookPhoneticGivenName"
        },
        {
            "area": "Address Book",
            "key": "8C8F001F",
            "name": "PidTagAddressBookPhoneticSurname"
        },
        {
            "area": "Address Book",
            "key": "800F101F",
            "name": "PidTagAddressBookProxyAddresses"
        },
        {
            "area": "Address Book",
            "key": "8015000D",
            "name": "PidTagAddressBookPublicDelegates"
        },
        {
            "area": "Address Book",
            "key": "800E000D",
            "name": "PidTagAddressBookReports"
        },
        {
            "area": "Address Book",
            "key": "08070003",
            "name": "PidTagAddressBookRoomCapacity"
        },
        {
            "area": "Address Book",
            "key": "8C96101F",
            "name": "PidTagAddressBookRoomContainers"
        },
        {
            "area": "Address Book",
            "key": "0809001F",
            "name": "PidTagAddressBookRoomDescription"
        },
        {
            "area": "Address Book",
            "key": "8CAC101F",
            "name": "PidTagAddressBookSenderHintTranslations"
        },
        {
            "area": "Address Book",
            "key": "8CA00003",
            "name": "PidTagAddressBookSeniorityIndex"
        },
        {
            "area": "Address Book",
            "key": "8011001F",
            "name": "PidTagAddressBookTargetAddress"
        },
        {
            "area": "Address Book",
            "key": "8CD9000D",
            "name": "PidTagAddressBookUnauthorizedSenders"
        },
        {
            "area": "Address Book",
            "key": "8C6A1102",
            "name": "PidTagAddressBookX509Certificate"
        },
        {
            "area": "Address Properties",
            "key": "3002001F",
            "name": "PidTagAddressType"
        },
        {
            "area": "Address Properties",
            "key": "0002000B",
            "name": "PidTagAlternateRecipientAllowed"
        },
        {
            "area": "Address Book",
            "key": "360C001F",
            "name": "PidTagAnr"
        },
        {
            "area": "Archive",
            "key": "301F0040",
            "name": "PidTagArchiveDate"
        },
        {
            "area": "Archive",
            "key": "301E0003",
            "name": "PidTagArchivePeriod"
        },
        {
            "area": "Archive",
            "key": "30180102",
            "name": "PidTagArchiveTag"
        },
        {
            "area": "Address Properties",
            "key": "3A30001F",
            "name": "PidTagAssistant"
        },
        {
            "area": "Address Properties",
            "key": "3A2E001F",
            "name": "PidTagAssistantTelephoneNumber"
        },
        {
            "area": "Sync",
            "key": "67AA000B",
            "name": "PidTagAssociated"
        },
        {
            "area": "Message Attachment Properties",
            "key": "370F0102",
            "name": "PidTagAttachAdditionalInformation"
        },
        {
            "area": "Message Attachment Properties",
            "key": "3711001F",
            "name": "PidTagAttachContentBase"
        },
        {
            "area": "Message Attachment Properties",
            "key": "3713001F",
            "name": "PidTagAttachContentLocation"
        },
        {
            "area": "Message Attachment Properties",
            "key": "37010102",
            "name": "PidTagAttachDataBinary"
        },
        {
            "area": "Message Attachment Properties",
            "key": "3701000D",
            "name": "PidTagAttachDataObject"
        },
        {
            "area": "Message Attachment Properties",
            "key": "37020102",
            "name": "PidTagAttachEncoding"
        },
        {
            "area": "Message Attachment Properties",
            "key": "3703001F",
            "name": "PidTagAttachExtension"
        },
        {
            "area": "Message Attachment Properties",
            "key": "3704001F",
            "name": "PidTagAttachFilename"
        },
        {
            "area": "Message Attachment Properties",
            "key": "37140003",
            "name": "PidTagAttachFlags"
        },
        {
            "area": "Message Attachment Properties",
            "key": "3707001F",
            "name": "PidTagAttachLongFilename"
        },
        {
            "area": "Message Attachment Properties",
            "key": "370D001F",
            "name": "PidTagAttachLongPathname"
        },
        {
            "area": "Message Attachment Properties",
            "key": "7FFF000B",
            "name": "PidTagAttachmentContactPhoto"
        },
        {
            "area": "Message Attachment Properties",
            "key": "7FFD0003",
            "name": "PidTagAttachmentFlags"
        },
        {
            "area": "Message Attachment Properties",
            "key": "7FFE000B",
            "name": "PidTagAttachmentHidden"
        },
        {
            "area": "Message Attachment Properties",
            "key": "7FFA0003",
            "name": "PidTagAttachmentLinkId"
        },
        {
            "area": "Message Attachment Properties",
            "key": "37050003",
            "name": "PidTagAttachMethod"
        },
        {
            "area": "Message Attachment Properties",
            "key": "370E001F",
            "name": "PidTagAttachMimeTag"
        },
        {
            "area": "Message Attachment Properties",
            "key": "0E210003",
            "name": "PidTagAttachNumber"
        },
        {
            "area": "Message Attachment Properties",
            "key": "3708001F",
            "name": "PidTagAttachPathname"
        },
        {
            "area": "Outlook Application",
            "key": "371A001F",
            "name": "PidTagAttachPayloadClass"
        },
        {
            "area": "Outlook Application",
            "key": "3719001F",
            "name": "PidTagAttachPayloadProviderGuidString"
        },
        {
            "area": "Message Attachment Properties",
            "key": "37090102",
            "name": "PidTagAttachRendering"
        },
        {
            "area": "Message Attachment Properties",
            "key": "0E200003",
            "name": "PidTagAttachSize"
        },
        {
            "area": "Message Attachment Properties",
            "key": "370A0102",
            "name": "PidTagAttachTag"
        },
        {
            "area": "Message Attachment Properties",
            "key": "370C001F",
            "name": "PidTagAttachTransportName"
        },
        {
            "area": "Access Control Properties",
            "key": "10F4000B",
            "name": "PidTagAttributeHidden"
        },
        {
            "area": "Access Control Properties",
            "key": "10F6000B",
            "name": "PidTagAttributeReadOnly"
        },
        {
            "area": "General Report Properties",
            "key": "0004001F",
            "name": "PidTagAutoForwardComment"
        },
        {
            "area": "General Report Properties",
            "key": "0005000B",
            "name": "PidTagAutoForwarded"
        },
        {
            "area": "Email",
            "key": "3FDF0003",
            "name": "PidTagAutoResponseSuppress"
        },
        {
            "area": "Contact Properties",
            "key": "3A420040",
            "name": "PidTagBirthday"
        },
        {
            "area": "Secure Messaging Properties",
            "key": "10960003",
            "name": "PidTagBlockStatus"
        },
        {
            "area": "General Message Properties",
            "key": "1000001F",
            "name": "PidTagBody"
        },
        {
            "area": "Exchange",
            "key": "1015001F",
            "name": "PidTagBodyContentId"
        },
        {
            "area": "MIME Properties",
            "key": "1014001F",
            "name": "PidTagBodyContentLocation"
        },
        {
            "area": "General Message Properties",
            "key": "1013001F",
            "name": "PidTagBodyHtml"
        },
        {
            "area": "Contact Properties",
            "key": "3A1B001F",
            "name": "PidTagBusiness2TelephoneNumber"
        },
        {
            "area": "Contact Properties",
            "key": "3A1B101F",
            "name": "PidTagBusiness2TelephoneNumbers"
        },
        {
            "area": "Contact Properties",
            "key": "3A24001F",
            "name": "PidTagBusinessFaxNumber"
        },
        {
            "area": "Contact Properties",
            "key": "3A51001F",
            "name": "PidTagBusinessHomePage"
        },
        {
            "area": "Contact Properties",
            "key": "3A08001F",
            "name": "PidTagBusinessTelephoneNumber"
        },
        {
            "area": "Contact Properties",
            "key": "3A02001F",
            "name": "PidTagCallbackTelephoneNumber"
        },
        {
            "area": "Unified Messaging",
            "key": "6806001F",
            "name": "PidTagCallId"
        },
        {
            "area": "Contact Properties",
            "key": "3A1E001F",
            "name": "PidTagCarTelephoneNumber"
        },
        {
            "area": "Exchange",
            "key": "10C50040",
            "name": "PidTagCdoRecurrenceid"
        },
        {
            "area": "History Properties",
            "key": "65E20102",
            "name": "PidTagChangeKey"
        },
        {
            "area": "Sync",
            "key": "67A40014",
            "name": "PidTagChangeNumber"
        },
        {
            "area": "Contact Properties",
            "key": "3A58101F",
            "name": "PidTagChildrensNames"
        },
        {
            "area": "Server-side Rules Properties",
            "key": "66450102",
            "name": "PidTagClientActions"
        },
        {
            "area": "Message Time Properties",
            "key": "00390040",
            "name": "PidTagClientSubmitTime"
        },
        {
            "area": "Exchange Profile Configuration",
            "key": "66C30003",
            "name": "PidTagCodePageId"
        },
        {
            "area": "Common",
            "key": "3004001F",
            "name": "PidTagComment"
        },
        {
            "area": "Contact Properties",
            "key": "3A57001F",
            "name": "PidTagCompanyMainTelephoneNumber"
        },
        {
            "area": "Contact Properties",
            "key": "3A16001F",
            "name": "PidTagCompanyName"
        },
        {
            "area": "Contact Properties",
            "key": "3A49001F",
            "name": "PidTagComputerNetworkName"
        },
        {
            "area": "ICS",
            "key": "3FF00102",
            "name": "PidTagConflictEntryId"
        },
        {
            "area": "Container Properties",
            "key": "3613001F",
            "name": "PidTagContainerClass"
        },
        {
            "area": "Container Properties",
            "key": "360F000D",
            "name": "PidTagContainerContents"
        },
        {
            "area": "Address Book",
            "key": "36000003",
            "name": "PidTagContainerFlags"
        },
        {
            "area": "Container Properties",
            "key": "360E000D",
            "name": "PidTagContainerHierarchy"
        },
        {
            "area": "Folder Properties",
            "key": "36020003",
            "name": "PidTagContentCount"
        },
        {
            "area": "Secure Messaging Properties",
            "key": "40760003",
            "name": "PidTagContentFilterSpamConfidenceLevel"
        },
        {
            "area": "Folder Properties",
            "key": "36030003",
            "name": "PidTagContentUnreadCount"
        },
        {
            "area": "Conversations",
            "key": "30130102",
            "name": "PidTagConversationId"
        },
        {
            "area": "General Message Properties",
            "key": "00710102",
            "name": "PidTagConversationIndex"
        },
        {
            "area": "Conversations",
            "key": "3016000B",
            "name": "PidTagConversationIndexTracking"
        },
        {
            "area": "General Message Properties",
            "key": "0070001F",
            "name": "PidTagConversationTopic"
        },
        {
            "area": "Contact Properties",
            "key": "3A26001F",
            "name": "PidTagCountry"
        },
        {
            "area": "Message Time Properties",
            "key": "30070040",
            "name": "PidTagCreationTime"
        },
        {
            "area": "ID Properties",
            "key": "3FF90102",
            "name": "PidTagCreatorEntryId"
        },
        {
            "area": "General Message Properties",
            "key": "3FF8001F",
            "name": "PidTagCreatorName"
        },
        {
            "area": "Contact Properties",
            "key": "3A4A001F",
            "name": "PidTagCustomerId"
        },
        {
            "area": "Server-side Rules Properties",
            "key": "6647000B",
            "name": "PidTagDamBackPatched"
        },
        {
            "area": "Server-side Rules Properties",
            "key": "66460102",
            "name": "PidTagDamOriginalEntryId"
        },
        {
            "area": "MapiContainer",
            "key": "36E5001F",
            "name": "PidTagDefaultPostMessageClass"
        },
        {
            "area": "Server-side Rules Properties",
            "key": "674100FB",
            "name": "PidTagDeferredActionMessageOriginalEntryId"
        },
        {
            "area": "MapiEnvelope",
            "key": "000F0040",
            "name": "PidTagDeferredDeliveryTime"
        },
        {
            "area": "MapiStatus",
            "key": "3FEB0003",
            "name": "PidTagDeferredSendNumber"
        },
        {
            "area": "MapiStatus",
            "key": "3FEF0040",
            "name": "PidTagDeferredSendTime"
        },
        {
            "area": "MapiStatus",
            "key": "3FEC0003",
            "name": "PidTagDeferredSendUnits"
        },
        {
            "area": "MapiStatus",
            "key": "3FE3000B",
            "name": "PidTagDelegatedByRule"
        },
        {
            "area": "MessageClassDefinedTransmittable",
            "key": "686B1003",
            "name": "PidTagDelegateFlags"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0E01000B",
            "name": "PidTagDeleteAfterSubmit"
        },
        {
            "area": "Server",
            "key": "670B0003",
            "name": "PidTagDeletedCountTotal"
        },
        {
            "area": "ExchangeFolder",
            "key": "668F0040",
            "name": "PidTagDeletedOn"
        },
        {
            "area": "Email",
            "key": "00100040",
            "name": "PidTagDeliverTime"
        },
        {
            "area": "MapiMailUser",
            "key": "3A18001F",
            "name": "PidTagDepartmentName"
        },
        {
            "area": "MapiCommon",
            "key": "30050003",
            "name": "PidTagDepth"
        },
        {
            "area": "Message Properties",
            "key": "0E02001F",
            "name": "PidTagDisplayBcc"
        },
        {
            "area": "Message Properties",
            "key": "0E03001F",
            "name": "PidTagDisplayCc"
        },
        {
            "area": "MapiCommon",
            "key": "3001001F",
            "name": "PidTagDisplayName"
        },
        {
            "area": "MapiMailUser",
            "key": "3A45001F",
            "name": "PidTagDisplayNamePrefix"
        },
        {
            "area": "Message Properties",
            "key": "0E04001F",
            "name": "PidTagDisplayTo"
        },
        {
            "area": "MapiAddressBook",
            "key": "39000003",
            "name": "PidTagDisplayType"
        },
        {
            "area": "MapiAddressBook",
            "key": "39050003",
            "name": "PidTagDisplayTypeEx"
        },
        {
            "area": "MapiCommon",
            "key": "3003001F",
            "name": "PidTagEmailAddress"
        },
        {
            "area": "MapiEnvelope Property set",
            "key": "00610040",
            "name": "PidTagEndDate"
        },
        {
            "area": "ID Properties",
            "key": "0FFF0102",
            "name": "PidTagEntryId"
        },
        {
            "area": "MessageClassDefinedNonTransmittable",
            "key": "7FFC0040",
            "name": "PidTagExceptionEndTime"
        },
        {
            "area": "MessageClassDefinedNonTransmittable",
            "key": "7FF90040",
            "name": "PidTagExceptionReplaceTime"
        },
        {
            "area": "MessageClassDefinedNonTransmittable",
            "key": "7FFB0040",
            "name": "PidTagExceptionStartTime"
        },
        {
            "area": "Calendar Document",
            "key": "0E840102",
            "name": "PidTagExchangeNTSecurityDescriptor"
        },
        {
            "area": "MapiStatus",
            "key": "3FED0003",
            "name": "PidTagExpiryNumber"
        },
        {
            "area": "MapiEnvelope",
            "key": "00150040",
            "name": "PidTagExpiryTime"
        },
        {
            "area": "MapiStatus",
            "key": "3FEE0003",
            "name": "PidTagExpiryUnits"
        },
        {
            "area": "MapiContainer",
            "key": "36DA0102",
            "name": "PidTagExtendedFolderFlags"
        },
        {
            "area": "Rules",
            "key": "0E990102",
            "name": "PidTagExtendedRuleMessageActions"
        },
        {
            "area": "Rules",
            "key": "0E9A0102",
            "name": "PidTagExtendedRuleMessageCondition"
        },
        {
            "area": "Rules",
            "key": "0E9B0003",
            "name": "PidTagExtendedRuleSizeLimit"
        },
        {
            "area": "Unified Messaging",
            "key": "68040003",
            "name": "PidTagFaxNumberOfPages"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "10910040",
            "name": "PidTagFlagCompleteTime"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "10900003",
            "name": "PidTagFlagStatus"
        },
        {
            "area": "ExchangeAdministrative",
            "key": "670E001F",
            "name": "PidTagFlatUrlName"
        },
        {
            "area": "MapiContainer",
            "key": "3610000D",
            "name": "PidTagFolderAssociatedContents"
        },
        {
            "area": "ID Properties",
            "key": "67480014",
            "name": "PidTagFolderId"
        },
        {
            "area": "ExchangeAdministrative",
            "key": "66A80003",
            "name": "PidTagFolderFlags"
        },
        {
            "area": "MapiContainer",
            "key": "36010003",
            "name": "PidTagFolderType"
        },
        {
            "area": "RenMessageFolder",
            "key": "10950003",
            "name": "PidTagFollowupIcon"
        },
        {
            "area": "MessageClassDefinedTransmittable",
            "key": "68690003",
            "name": "PidTagFreeBusyCountMonths"
        },
        {
            "area": "MapiContainer",
            "key": "36E41102",
            "name": "PidTagFreeBusyEntryIds"
        },
        {
            "area": "MessageClassDefinedTransmittable",
            "key": "6849001F",
            "name": "PidTagFreeBusyMessageEmailAddress"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68480003",
            "name": "PidTagFreeBusyPublishEnd"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68470003",
            "name": "PidTagFreeBusyPublishStart"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68680040",
            "name": "PidTagFreeBusyRangeTimestamp"
        },
        {
            "area": "MapiMailUser",
            "key": "3A4C001F",
            "name": "PidTagFtpSite"
        },
        {
            "area": "MessageClassDefinedTransmittable",
            "key": "6846000B",
            "name": "PidTagGatewayNeedsToRefresh"
        },
        {
            "area": "MapiMailUser",
            "key": "3A4D0002",
            "name": "PidTagGender"
        },
        {
            "area": "MapiMailUser",
            "key": "3A05001F",
            "name": "PidTagGeneration"
        },
        {
            "area": "MapiMailUser",
            "key": "3A06001F",
            "name": "PidTagGivenName"
        },
        {
            "area": "MapiMailUser",
            "key": "3A07001F",
            "name": "PidTagGovernmentIdNumber"
        },
        {
            "area": "Message Attachment Properties Property set",
            "key": "0E1B000B",
            "name": "PidTagHasAttachments"
        },
        {
            "area": "Rules",
            "key": "3FEA000B",
            "name": "PidTagHasDeferredActionMessages"
        },
        {
            "area": "ExchangeMessageReadOnly",
            "key": "664A000B",
            "name": "PidTagHasNamedProperties"
        },
        {
            "area": "ExchangeFolder",
            "key": "663A000B",
            "name": "PidTagHasRules"
        },
        {
            "area": "ExchangeFolder",
            "key": "663E0003",
            "name": "PidTagHierarchyChangeNumber"
        },
        {
            "area": "TransportEnvelope",
            "key": "40820040",
            "name": "PidTagHierRev"
        },
        {
            "area": "MapiMailUser",
            "key": "3A43001F",
            "name": "PidTagHobbies"
        },
        {
            "area": "MapiMailUser",
            "key": "3A2F001F",
            "name": "PidTagHome2TelephoneNumber"
        },
        {
            "area": "MapiMailUser",
            "key": "3A2F101F",
            "name": "PidTagHome2TelephoneNumbers"
        },
        {
            "area": "MapiMailUser",
            "key": "3A59001F",
            "name": "PidTagHomeAddressCity"
        },
        {
            "area": "MapiMailUser",
            "key": "3A5A001F",
            "name": "PidTagHomeAddressCountry"
        },
        {
            "area": "MapiMailUser",
            "key": "3A5B001F",
            "name": "PidTagHomeAddressPostalCode"
        },
        {
            "area": "MapiMailUser",
            "key": "3A5E001F",
            "name": "PidTagHomeAddressPostOfficeBox"
        },
        {
            "area": "MapiMailUser",
            "key": "3A5C001F",
            "name": "PidTagHomeAddressStateOrProvince"
        },
        {
            "area": "MapiMailUser",
            "key": "3A5D001F",
            "name": "PidTagHomeAddressStreet"
        },
        {
            "area": "MapiMailUser",
            "key": "3A25001F",
            "name": "PidTagHomeFaxNumber"
        },
        {
            "area": "MapiMailUser",
            "key": "3A09001F",
            "name": "PidTagHomeTelephoneNumber"
        },
        {
            "area": "General Message Properties",
            "key": "10130102",
            "name": "PidTagHtml"
        },
        {
            "area": "Calendar",
            "key": "10C40040",
            "name": "PidTagICalendarEndTime"
        },
        {
            "area": "Calendar",
            "key": "10CA0040",
            "name": "PidTagICalendarReminderNextTime"
        },
        {
            "area": "Calendar Property set",
            "key": "10C30040",
            "name": "PidTagICalendarStartTime"
        },
        {
            "area": "General Message Properties",
            "key": "10800003",
            "name": "PidTagIconIndex"
        },
        {
            "area": "General Message Properties",
            "key": "00170003",
            "name": "PidTagImportance"
        },
        {
            "area": "Conflict Note",
            "key": "666C000B",
            "name": "PidTagInConflict"
        },
        {
            "area": "MAPI Display Tables",
            "key": "3F080003",
            "name": "PidTagInitialDetailsPane"
        },
        {
            "area": "Address Properties",
            "key": "3A0A001F",
            "name": "PidTagInitials"
        },
        {
            "area": "General Message Properties",
            "key": "1042001F",
            "name": "PidTagInReplyToId"
        },
        {
            "area": "Table Properties",
            "key": "0FF60102",
            "name": "PidTagInstanceKey"
        },
        {
            "area": "ProviderDefinedNonTransmittable",
            "key": "674E0003",
            "name": "PidTagInstanceNum"
        },
        {
            "area": "ProviderDefinedNonTransmittable",
            "key": "674D0014",
            "name": "PidTagInstID"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "3FDE0003",
            "name": "PidTagInternetCodepage"
        },
        {
            "area": "MIME Properties",
            "key": "59020003",
            "name": "PidTagInternetMailOverrideFormat"
        },
        {
            "area": "MIME Properties",
            "key": "1035001F",
            "name": "PidTagInternetMessageId"
        },
        {
            "area": "MIME Properties",
            "key": "1039001F",
            "name": "PidTagInternetReferences"
        },
        {
            "area": "Folder Properties",
            "key": "36D00102",
            "name": "PidTagIpmAppointmentEntryId"
        },
        {
            "area": "Folder Properties",
            "key": "36D10102",
            "name": "PidTagIpmContactEntryId"
        },
        {
            "area": "Folder Properties",
            "key": "36D70102",
            "name": "PidTagIpmDraftsEntryId"
        },
        {
            "area": "Folder Properties",
            "key": "36D20102",
            "name": "PidTagIpmJournalEntryId"
        },
        {
            "area": "Folder Properties",
            "key": "36D30102",
            "name": "PidTagIpmNoteEntryId"
        },
        {
            "area": "Folder Properties",
            "key": "36D40102",
            "name": "PidTagIpmTaskEntryId"
        },
        {
            "area": "Address Properties",
            "key": "3A2D001F",
            "name": "PidTagIsdnNumber"
        },
        {
            "area": "Spam",
            "key": "61030003",
            "name": "PidTagJunkAddRecipientsToSafeSendersList"
        },
        {
            "area": "Spam",
            "key": "61000003",
            "name": "PidTagJunkIncludeContacts"
        },
        {
            "area": "Spam",
            "key": "61020003",
            "name": "PidTagJunkPermanentlyDelete"
        },
        {
            "area": "Spam",
            "key": "6107000B",
            "name": "PidTagJunkPhishingEnableLinks"
        },
        {
            "area": "Spam",
            "key": "61010003",
            "name": "PidTagJunkThreshold"
        },
        {
            "area": "Address Properties",
            "key": "3A0B001F",
            "name": "PidTagKeyword"
        },
        {
            "area": "Address Properties",
            "key": "3A0C001F",
            "name": "PidTagLanguage"
        },
        {
            "area": "Message Time Properties",
            "key": "30080040",
            "name": "PidTagLastModificationTime"
        },
        {
            "area": "History Properties",
            "key": "3FFB0102",
            "name": "PidTagLastModifierEntryId"
        },
        {
            "area": "History Properties",
            "key": "3FFA001F",
            "name": "PidTagLastModifierName"
        },
        {
            "area": "History Properties",
            "key": "10810003",
            "name": "PidTagLastVerbExecuted"
        },
        {
            "area": "History Properties",
            "key": "10820040",
            "name": "PidTagLastVerbExecutionTime"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "1043001F",
            "name": "PidTagListHelp"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "1044001F",
            "name": "PidTagListSubscribe"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "1045001F",
            "name": "PidTagListUnsubscribe"
        },
        {
            "area": "Server",
            "key": "67090040",
            "name": "PidTagLocalCommitTime"
        },
        {
            "area": "Server",
            "key": "670A0040",
            "name": "PidTagLocalCommitTimeMax"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "66A10003",
            "name": "PidTagLocaleId"
        },
        {
            "area": "Address Properties",
            "key": "3A27001F",
            "name": "PidTagLocality"
        },
        {
            "area": "Address Properties",
            "key": "3A0D001F",
            "name": "PidTagLocation"
        },
        {
            "area": "Message Store Properties",
            "key": "661B0102",
            "name": "PidTagMailboxOwnerEntryId"
        },
        {
            "area": "Message Store Properties",
            "key": "661C001F",
            "name": "PidTagMailboxOwnerName"
        },
        {
            "area": "Address Properties",
            "key": "3A4E001F",
            "name": "PidTagManagerName"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "0FF80102",
            "name": "PidTagMappingSignature"
        },
        {
            "area": "Message Store Properties",
            "key": "666D0003",
            "name": "PidTagMaximumSubmitMessageSize"
        },
        {
            "area": "Access Control Properties",
            "key": "66710014",
            "name": "PidTagMemberId"
        },
        {
            "area": "Access Control Properties",
            "key": "6672001F",
            "name": "PidTagMemberName"
        },
        {
            "area": "Access Control Properties",
            "key": "66730003",
            "name": "PidTagMemberRights"
        },
        {
            "area": "Message Attachment Properties",
            "key": "0E13000D",
            "name": "PidTagMessageAttachments"
        },
        {
            "area": "General Message Properties",
            "key": "0058000B",
            "name": "PidTagMessageCcMe"
        },
        {
            "area": "Common Property set",
            "key": "001A001F",
            "name": "PidTagMessageClass"
        },
        {
            "area": "Common",
            "key": "3FFD0003",
            "name": "PidTagMessageCodepage"
        },
        {
            "area": "Message Time Properties",
            "key": "0E060040",
            "name": "PidTagMessageDeliveryTime"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "59090003",
            "name": "PidTagMessageEditorFormat"
        },
        {
            "area": "General Message Properties",
            "key": "0E070003",
            "name": "PidTagMessageFlags"
        },
        {
            "area": "Address Properties",
            "key": "3A0F001F",
            "name": "PidTagMessageHandlingSystemCommonName"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "3FF10003",
            "name": "PidTagMessageLocaleId"
        },
        {
            "area": "General Message Properties",
            "key": "0059000B",
            "name": "PidTagMessageRecipientMe"
        },
        {
            "area": "Address Properties",
            "key": "0E12000D",
            "name": "PidTagMessageRecipients"
        },
        {
            "area": "General Message Properties",
            "key": "0E080003",
            "name": "PidTagMessageSize"
        },
        {
            "area": "General Message Properties",
            "key": "0E080014",
            "name": "PidTagMessageSizeExtended"
        },
        {
            "area": "General Message Properties",
            "key": "0E170003",
            "name": "PidTagMessageStatus"
        },
        {
            "area": "Email",
            "key": "00470102",
            "name": "PidTagMessageSubmissionId"
        },
        {
            "area": "General Message Properties",
            "key": "0057000B",
            "name": "PidTagMessageToMe"
        },
        {
            "area": "ID Properties",
            "key": "674A0014",
            "name": "PidTagMid"
        },
        {
            "area": "Address Properties",
            "key": "3A44001F",
            "name": "PidTagMiddleName"
        },
        {
            "area": "MIME properties",
            "key": "64F00102",
            "name": "PidTagMimeSkeleton"
        },
        {
            "area": "Address Properties",
            "key": "3A1C001F",
            "name": "PidTagMobileTelephoneNumber"
        },
        {
            "area": "BestBody",
            "key": "10160003",
            "name": "PidTagNativeBody"
        },
        {
            "area": "Outlook Application",
            "key": "0E29001F",
            "name": "PidTagNextSendAcct"
        },
        {
            "area": "Address Properties",
            "key": "3A4F001F",
            "name": "PidTagNickname"
        },
        {
            "area": "Email",
            "key": "0C050003",
            "name": "PidTagNonDeliveryReportDiagCode"
        },
        {
            "area": "Email",
            "key": "0C040003",
            "name": "PidTagNonDeliveryReportReasonCode"
        },
        {
            "area": "Email",
            "key": "0C200003",
            "name": "PidTagNonDeliveryReportStatusCode"
        },
        {
            "area": "Email",
            "key": "0E1D001F",
            "name": "PidTagNormalizedSubject"
        },
        {
            "area": "Common",
            "key": "0FFE0003",
            "name": "PidTagObjectType"
        },
        {
            "area": "Address Properties",
            "key": "3A19001F",
            "name": "PidTagOfficeLocation"
        },
        {
            "area": "Offline Address Book Properties",
            "key": "6802001E",
            "name": "PidTagOfflineAddressBookContainerGuid"
        },
        {
            "area": "Offline Address Book Properties",
            "key": "6804001E",
            "name": "PidTagOfflineAddressBookDistinguishedName"
        },
        {
            "area": "Offline Address Book Properties",
            "key": "68030003",
            "name": "PidTagOfflineAddressBookMessageClass"
        },
        {
            "area": "Offline Address Book Properties",
            "key": "6800001F",
            "name": "PidTagOfflineAddressBookName"
        },
        {
            "area": "Offline Address Book Properties",
            "key": "68010003",
            "name": "PidTagOfflineAddressBookSequence"
        },
        {
            "area": "Offline Address Book Properties",
            "key": "68051003",
            "name": "PidTagOfflineAddressBookTruncatedProperties"
        },
        {
            "area": "Tasks",
            "key": "36E20003",
            "name": "PidTagOrdinalMost"
        },
        {
            "area": "Address Properties",
            "key": "3A10001F",
            "name": "PidTagOrganizationalIdNumber"
        },
        {
            "area": "Email",
            "key": "004C0102",
            "name": "PidTagOriginalAuthorEntryId"
        },
        {
            "area": "Email",
            "key": "004D001F",
            "name": "PidTagOriginalAuthorName"
        },
        {
            "area": "General Message Properties",
            "key": "00550040",
            "name": "PidTagOriginalDeliveryTime"
        },
        {
            "area": "General Message Properties",
            "key": "0072001F",
            "name": "PidTagOriginalDisplayBcc"
        },
        {
            "area": "General Message Properties",
            "key": "0073001F",
            "name": "PidTagOriginalDisplayCc"
        },
        {
            "area": "General Message Properties",
            "key": "0074001F",
            "name": "PidTagOriginalDisplayTo"
        },
        {
            "area": "General Message Properties",
            "key": "3A120102",
            "name": "PidTagOriginalEntryId"
        },
        {
            "area": "Secure Messaging Properties",
            "key": "004B001F",
            "name": "PidTagOriginalMessageClass"
        },
        {
            "area": "Mail",
            "key": "1046001F",
            "name": "PidTagOriginalMessageId"
        },
        {
            "area": "General Message Properties",
            "key": "0066001F",
            "name": "PidTagOriginalSenderAddressType"
        },
        {
            "area": "General Message Properties",
            "key": "0067001F",
            "name": "PidTagOriginalSenderEmailAddress"
        },
        {
            "area": "General Message Properties",
            "key": "005B0102",
            "name": "PidTagOriginalSenderEntryId"
        },
        {
            "area": "General Message Properties",
            "key": "005A001F",
            "name": "PidTagOriginalSenderName"
        },
        {
            "area": "General Message Properties",
            "key": "005C0102",
            "name": "PidTagOriginalSenderSearchKey"
        },
        {
            "area": "General Message Properties",
            "key": "002E0003",
            "name": "PidTagOriginalSensitivity"
        },
        {
            "area": "General Message Properties",
            "key": "0068001F",
            "name": "PidTagOriginalSentRepresentingAddressType"
        },
        {
            "area": "General Message Properties",
            "key": "0069001F",
            "name": "PidTagOriginalSentRepresentingEmailAddress"
        },
        {
            "area": "General Message Properties",
            "key": "005E0102",
            "name": "PidTagOriginalSentRepresentingEntryId"
        },
        {
            "area": "General Message Properties",
            "key": "005D001F",
            "name": "PidTagOriginalSentRepresentingName"
        },
        {
            "area": "General Message Properties",
            "key": "005F0102",
            "name": "PidTagOriginalSentRepresentingSearchKey"
        },
        {
            "area": "General Message Properties",
            "key": "0049001F",
            "name": "PidTagOriginalSubject"
        },
        {
            "area": "General Message Properties",
            "key": "004E0040",
            "name": "PidTagOriginalSubmitTime"
        },
        {
            "area": "MIME Properties",
            "key": "0023000B",
            "name": "PidTagOriginatorDeliveryReportRequested"
        },
        {
            "area": "MIME Properties",
            "key": "0C08000B",
            "name": "PidTagOriginatorNonDeliveryReportRequested"
        },
        {
            "area": "Contact Properties",
            "key": "7C24000B",
            "name": "PidTagOscSyncEnabled"
        },
        {
            "area": "Address Properties",
            "key": "3A5F001F",
            "name": "PidTagOtherAddressCity"
        },
        {
            "area": "Address Properties",
            "key": "3A60001F",
            "name": "PidTagOtherAddressCountry"
        },
        {
            "area": "Address Properties",
            "key": "3A61001F",
            "name": "PidTagOtherAddressPostalCode"
        },
        {
            "area": "Address Properties",
            "key": "3A64001F",
            "name": "PidTagOtherAddressPostOfficeBox"
        },
        {
            "area": "Address Properties",
            "key": "3A62001F",
            "name": "PidTagOtherAddressStateOrProvince"
        },
        {
            "area": "Address Properties",
            "key": "3A63001F",
            "name": "PidTagOtherAddressStreet"
        },
        {
            "area": "Address Properties",
            "key": "3A1F001F",
            "name": "PidTagOtherTelephoneNumber"
        },
        {
            "area": "Message Store Properties",
            "key": "661D000B",
            "name": "PidTagOutOfOfficeState"
        },
        {
            "area": "Appointment",
            "key": "00620003",
            "name": "PidTagOwnerAppointmentId"
        },
        {
            "area": "Address Properties",
            "key": "3A21001F",
            "name": "PidTagPagerTelephoneNumber"
        },
        {
            "area": "ID Properties",
            "key": "0E090102",
            "name": "PidTagParentEntryId"
        },
        {
            "area": "ID Properties",
            "key": "67490014",
            "name": "PidTagParentFolderId"
        },
        {
            "area": "MapiEnvelope",
            "key": "00250102",
            "name": "PidTagParentKey"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65E10102",
            "name": "PidTagParentSourceKey"
        },
        {
            "area": "MapiMailUser",
            "key": "3A50001F",
            "name": "PidTagPersonalHomePage"
        },
        {
            "area": "Archive",
            "key": "30190102",
            "name": "PidTagPolicyTag"
        },
        {
            "area": "MapiMailUser",
            "key": "3A15001F",
            "name": "PidTagPostalAddress"
        },
        {
            "area": "MapiMailUser",
            "key": "3A2A001F",
            "name": "PidTagPostalCode"
        },
        {
            "area": "MapiMailUser",
            "key": "3A2B001F",
            "name": "PidTagPostOfficeBox"
        },
        {
            "area": "Sync",
            "key": "65E30102",
            "name": "PidTagPredecessorChangeList"
        },
        {
            "area": "MapiMailUser",
            "key": "3A23001F",
            "name": "PidTagPrimaryFaxNumber"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0E28001F",
            "name": "PidTagPrimarySendAccount"
        },
        {
            "area": "MapiMailUser",
            "key": "3A1A001F",
            "name": "PidTagPrimaryTelephoneNumber"
        },
        {
            "area": "Email",
            "key": "00260003",
            "name": "PidTagPriority"
        },
        {
            "area": "Calendar",
            "key": "7D01000B",
            "name": "PidTagProcessed"
        },
        {
            "area": "MapiMailUser",
            "key": "3A46001F",
            "name": "PidTagProfession"
        },
        {
            "area": "Exchange Administrative",
            "key": "666A0003",
            "name": "PidTagProhibitReceiveQuota"
        },
        {
            "area": "ExchangeAdministrative",
            "key": "666E0003",
            "name": "PidTagProhibitSendQuota"
        },
        {
            "area": "TransportEnvelope",
            "key": "4083001F",
            "name": "PidTagPurportedSenderDomain"
        },
        {
            "area": "MapiMailUser",
            "key": "3A1D001F",
            "name": "PidTagRadioTelephoneNumber"
        },
        {
            "area": "MapiNonTransmittable Property set",
            "key": "0E69000B",
            "name": "PidTagRead"
        },
        {
            "area": "Transport Envelope",
            "key": "4029001F",
            "name": "PidTagReadReceiptAddressType"
        },
        {
            "area": "Transport Envelope",
            "key": "402A001F",
            "name": "PidTagReadReceiptEmailAddress"
        },
        {
            "area": "MapiEnvelope",
            "key": "00460102",
            "name": "PidTagReadReceiptEntryId"
        },
        {
            "area": "Transport Envelope",
            "key": "402B001F",
            "name": "PidTagReadReceiptName"
        },
        {
            "area": "Email",
            "key": "0029000B",
            "name": "PidTagReadReceiptRequested"
        },
        {
            "area": "MapiEnvelope",
            "key": "00530102",
            "name": "PidTagReadReceiptSearchKey"
        },
        {
            "area": "Mail",
            "key": "5D05001F",
            "name": "PidTagReadReceiptSmtpAddress"
        },
        {
            "area": "Email",
            "key": "002A0040",
            "name": "PidTagReceiptTime"
        },
        {
            "area": "MapiEnvelope",
            "key": "0075001F",
            "name": "PidTagReceivedByAddressType"
        },
        {
            "area": "Address Properties",
            "key": "0076001F",
            "name": "PidTagReceivedByEmailAddress"
        },
        {
            "area": "Address Properties",
            "key": "003F0102",
            "name": "PidTagReceivedByEntryId"
        },
        {
            "area": "Address Properties",
            "key": "0040001F",
            "name": "PidTagReceivedByName"
        },
        {
            "area": "Address Properties",
            "key": "00510102",
            "name": "PidTagReceivedBySearchKey"
        },
        {
            "area": "Mail",
            "key": "5D07001F",
            "name": "PidTagReceivedBySmtpAddress"
        },
        {
            "area": "Address Properties",
            "key": "0077001F",
            "name": "PidTagReceivedRepresentingAddressType"
        },
        {
            "area": "Address Properties",
            "key": "0078001F",
            "name": "PidTagReceivedRepresentingEmailAddress"
        },
        {
            "area": "Address Properties",
            "key": "00430102",
            "name": "PidTagReceivedRepresentingEntryId"
        },
        {
            "area": "Address Properties",
            "key": "0044001F",
            "name": "PidTagReceivedRepresentingName"
        },
        {
            "area": "Address Properties",
            "key": "00520102",
            "name": "PidTagReceivedRepresentingSearchKey"
        },
        {
            "area": "Mail",
            "key": "5D08001F",
            "name": "PidTagReceivedRepresentingSmtpAddress"
        },
        {
            "area": "TransportRecipient",
            "key": "5FF6001F",
            "name": "PidTagRecipientDisplayName"
        },
        {
            "area": "ID Properties",
            "key": "5FF70102",
            "name": "PidTagRecipientEntryId"
        },
        {
            "area": "TransportRecipient",
            "key": "5FFD0003",
            "name": "PidTagRecipientFlags"
        },
        {
            "area": "TransportRecipient",
            "key": "5FDF0003",
            "name": "PidTagRecipientOrder"
        },
        {
            "area": "TransportRecipient",
            "key": "5FE1000B",
            "name": "PidTagRecipientProposed"
        },
        {
            "area": "TransportRecipient",
            "key": "5FE40040",
            "name": "PidTagRecipientProposedEndTime"
        },
        {
            "area": "TransportRecipient",
            "key": "5FE30040",
            "name": "PidTagRecipientProposedStartTime"
        },
        {
            "area": "MapiEnvelope",
            "key": "002B000B",
            "name": "PidTagRecipientReassignmentProhibited"
        },
        {
            "area": "TransportRecipient",
            "key": "5FFF0003",
            "name": "PidTagRecipientTrackStatus"
        },
        {
            "area": "TransportRecipient",
            "key": "5FFB0040",
            "name": "PidTagRecipientTrackStatusTime"
        },
        {
            "area": "MapiRecipient",
            "key": "0C150003",
            "name": "PidTagRecipientType"
        },
        {
            "area": "ID Properties",
            "key": "0FF90102",
            "name": "PidTagRecordKey"
        },
        {
            "area": "MapiMailUser",
            "key": "3A47001F",
            "name": "PidTagReferredByName"
        },
        {
            "area": "MapiContainer",
            "key": "36D50102",
            "name": "PidTagRemindersOnlineEntryId"
        },
        {
            "area": "Email",
            "key": "0C21001F",
            "name": "PidTagRemoteMessageTransferAgent"
        },
        {
            "area": "MapiAttachment",
            "key": "370B0003",
            "name": "PidTagRenderingPosition"
        },
        {
            "area": "MapiEnvelope",
            "key": "004F0102",
            "name": "PidTagReplyRecipientEntries"
        },
        {
            "area": "MapiEnvelope",
            "key": "0050001F",
            "name": "PidTagReplyRecipientNames"
        },
        {
            "area": "MapiRecipient",
            "key": "0C17000B",
            "name": "PidTagReplyRequested"
        },
        {
            "area": "Rules",
            "key": "65C20102",
            "name": "PidTagReplyTemplateId"
        },
        {
            "area": "MapiEnvelope",
            "key": "00300040",
            "name": "PidTagReplyTime"
        },
        {
            "area": "Email",
            "key": "0080001F",
            "name": "PidTagReportDisposition"
        },
        {
            "area": "Email",
            "key": "0081001F",
            "name": "PidTagReportDispositionMode"
        },
        {
            "area": "MapiEnvelope",
            "key": "00450102",
            "name": "PidTagReportEntryId"
        },
        {
            "area": "Email",
            "key": "6820001F",
            "name": "PidTagReportingMessageTransferAgent"
        },
        {
            "area": "MapiEnvelope",
            "key": "003A001F",
            "name": "PidTagReportName"
        },
        {
            "area": "MapiEnvelope",
            "key": "00540102",
            "name": "PidTagReportSearchKey"
        },
        {
            "area": "MapiEnvelope",
            "key": "00310102",
            "name": "PidTagReportTag"
        },
        {
            "area": "MapiMessage",
            "key": "1001001F",
            "name": "PidTagReportText"
        },
        {
            "area": "MapiEnvelope Property set",
            "key": "00320040",
            "name": "PidTagReportTime"
        },
        {
            "area": "MapiStatus",
            "key": "3FE70003",
            "name": "PidTagResolveMethod"
        },
        {
            "area": "MapiEnvelope Property set",
            "key": "0063000B",
            "name": "PidTagResponseRequested"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0E0F000B",
            "name": "PidTagResponsibility"
        },
        {
            "area": "Archive",
            "key": "301C0040",
            "name": "PidTagRetentionDate"
        },
        {
            "area": "Archive",
            "key": "301D0003",
            "name": "PidTagRetentionFlags"
        },
        {
            "area": "Archive",
            "key": "301A0003",
            "name": "PidTagRetentionPeriod"
        },
        {
            "area": "ExchangeFolder",
            "key": "66390003",
            "name": "PidTagRights"
        },
        {
            "area": "Configuration",
            "key": "7C060003",
            "name": "PidTagRoamingDatatypes"
        },
        {
            "area": "Configuration",
            "key": "7C070102",
            "name": "PidTagRoamingDictionary"
        },
        {
            "area": "Configuration",
            "key": "7C080102",
            "name": "PidTagRoamingXmlStream"
        },
        {
            "area": "MapiCommon",
            "key": "30000003",
            "name": "PidTagRowid"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0FF50003",
            "name": "PidTagRowType"
        },
        {
            "area": "Email",
            "key": "10090102",
            "name": "PidTagRtfCompressed"
        },
        {
            "area": "Email",
            "key": "0E1F000B",
            "name": "PidTagRtfInSync"
        },
        {
            "area": "ExchangeMessageReadOnly",
            "key": "66500003",
            "name": "PidTagRuleActionNumber"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "668000FE",
            "name": "PidTagRuleActions"
        },
        {
            "area": "ExchangeMessageReadOnly",
            "key": "66490003",
            "name": "PidTagRuleActionType"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "667900FD",
            "name": "PidTagRuleCondition"
        },
        {
            "area": "ExchangeMessageReadOnly",
            "key": "66480003",
            "name": "PidTagRuleError"
        },
        {
            "area": "ExchangeMessageReadOnly",
            "key": "66510102",
            "name": "PidTagRuleFolderEntryId"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "66740014",
            "name": "PidTagRuleId"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "66750102",
            "name": "PidTagRuleIds"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "66830003",
            "name": "PidTagRuleLevel"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65ED0003",
            "name": "PidTagRuleMessageLevel"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65EC001F",
            "name": "PidTagRuleMessageName"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65EB001F",
            "name": "PidTagRuleMessageProvider"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65EE0102",
            "name": "PidTagRuleMessageProviderData"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65F30003",
            "name": "PidTagRuleMessageSequence"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65E90003",
            "name": "PidTagRuleMessageState"
        },
        {
            "area": "ExchangeNonTransmittableReserved",
            "key": "65EA0003",
            "name": "PidTagRuleMessageUserFlags"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "6682001F",
            "name": "PidTagRuleName"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "6681001F",
            "name": "PidTagRuleProvider"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "66840102",
            "name": "PidTagRuleProviderData"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "66760003",
            "name": "PidTagRuleSequence"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "66770003",
            "name": "PidTagRuleState"
        },
        {
            "area": "Server-Side Rules Properties",
            "key": "66780003",
            "name": "PidTagRuleUserFlags"
        },
        {
            "area": "Message Class Defined Transmittable",
            "key": "68020102",
            "name": "PidTagRwRulesStream"
        },
        {
            "area": "Free/Busy Properties",
            "key": "686A0102",
            "name": "PidTagScheduleInfoAppointmentTombstone"
        },
        {
            "area": "Free/Busy Properties",
            "key": "686D000B",
            "name": "PidTagScheduleInfoAutoAcceptAppointments"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68451102",
            "name": "PidTagScheduleInfoDelegateEntryIds"
        },
        {
            "area": "Free/Busy Properties",
            "key": "6844101F",
            "name": "PidTagScheduleInfoDelegateNames"
        },
        {
            "area": "Free/Busy Properties",
            "key": "684A101F",
            "name": "PidTagScheduleInfoDelegateNamesW"
        },
        {
            "area": "Free/Busy Properties",
            "key": "6842000B",
            "name": "PidTagScheduleInfoDelegatorWantsCopy"
        },
        {
            "area": "Free/Busy Properties",
            "key": "684B000B",
            "name": "PidTagScheduleInfoDelegatorWantsInfo"
        },
        {
            "area": "Free/Busy Properties",
            "key": "686F000B",
            "name": "PidTagScheduleInfoDisallowOverlappingAppts"
        },
        {
            "area": "Free/Busy Properties",
            "key": "686E000B",
            "name": "PidTagScheduleInfoDisallowRecurringAppts"
        },
        {
            "area": "Free/Busy Properties",
            "key": "6843000B",
            "name": "PidTagScheduleInfoDontMailDelegates"
        },
        {
            "area": "Free/Busy Properties",
            "key": "686C0102",
            "name": "PidTagScheduleInfoFreeBusy"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68561102",
            "name": "PidTagScheduleInfoFreeBusyAway"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68541102",
            "name": "PidTagScheduleInfoFreeBusyBusy"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68501102",
            "name": "PidTagScheduleInfoFreeBusyMerged"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68521102",
            "name": "PidTagScheduleInfoFreeBusyTentative"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68551003",
            "name": "PidTagScheduleInfoMonthsAway"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68531003",
            "name": "PidTagScheduleInfoMonthsBusy"
        },
        {
            "area": "Free/Busy Properties",
            "key": "684F1003",
            "name": "PidTagScheduleInfoMonthsMerged"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68511003",
            "name": "PidTagScheduleInfoMonthsTentative"
        },
        {
            "area": "Free/Busy Properties",
            "key": "68410003",
            "name": "PidTagScheduleInfoResourceType"
        },
        {
            "area": "ExchangeMessageStore",
            "key": "66220102",
            "name": "PidTagSchedulePlusFreeBusyEntryId"
        },
        {
            "area": "Address Book",
            "key": "00040102",
            "name": "PidTagScriptData"
        },
        {
            "area": "Search",
            "key": "68450102",
            "name": "PidTagSearchFolderDefinition"
        },
        {
            "area": "Search",
            "key": "68480003",
            "name": "PidTagSearchFolderEfpFlags"
        },
        {
            "area": "Search",
            "key": "683A0003",
            "name": "PidTagSearchFolderExpiration"
        },
        {
            "area": "Search",
            "key": "68420102",
            "name": "PidTagSearchFolderId"
        },
        {
            "area": "Search",
            "key": "68340003",
            "name": "PidTagSearchFolderLastUsed"
        },
        {
            "area": "Search",
            "key": "68440102",
            "name": "PidTagSearchFolderRecreateInfo"
        },
        {
            "area": "Search",
            "key": "68460003",
            "name": "PidTagSearchFolderStorageType"
        },
        {
            "area": "Search",
            "key": "68470003",
            "name": "PidTagSearchFolderTag"
        },
        {
            "area": "Search",
            "key": "68410003",
            "name": "PidTagSearchFolderTemplateId"
        },
        {
            "area": "ID Properties",
            "key": "300B0102",
            "name": "PidTagSearchKey"
        },
        {
            "area": "Access Control Properties",
            "key": "0E6A001F",
            "name": "PidTagSecurityDescriptorAsXml"
        },
        {
            "area": "AB Container",
            "key": "3609000B",
            "name": "PidTagSelectable"
        },
        {
            "area": "Address Properties",
            "key": "0C1E001F",
            "name": "PidTagSenderAddressType"
        },
        {
            "area": "Address Properties",
            "key": "0C1F001F",
            "name": "PidTagSenderEmailAddress"
        },
        {
            "area": "Address Properties",
            "key": "0C190102",
            "name": "PidTagSenderEntryId"
        },
        {
            "area": "Secure Messaging Properties",
            "key": "40790003",
            "name": "PidTagSenderIdStatus"
        },
        {
            "area": "Address Properties",
            "key": "0C1A001F",
            "name": "PidTagSenderName"
        },
        {
            "area": "Address Properties",
            "key": "0C1D0102",
            "name": "PidTagSenderSearchKey"
        },
        {
            "area": "Mail",
            "key": "5D01001F",
            "name": "PidTagSenderSmtpAddress"
        },
        {
            "area": "Unified Messaging",
            "key": "6802001F",
            "name": "PidTagSenderTelephoneNumber"
        },
        {
            "area": "Address Properties",
            "key": "3A710003",
            "name": "PidTagSendInternetEncoding"
        },
        {
            "area": "Address Properties",
            "key": "3A40000B",
            "name": "PidTagSendRichInfo"
        },
        {
            "area": "General Message Properties",
            "key": "00360003",
            "name": "PidTagSensitivity"
        },
        {
            "area": "ProviderDefinedNonTransmittable",
            "key": "674000FB",
            "name": "PidTagSentMailSvrEID"
        },
        {
            "area": "Address Properties",
            "key": "0064001F",
            "name": "PidTagSentRepresentingAddressType"
        },
        {
            "area": "Address Properties",
            "key": "0065001F",
            "name": "PidTagSentRepresentingEmailAddress"
        },
        {
            "area": "Address Properties",
            "key": "00410102",
            "name": "PidTagSentRepresentingEntryId"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "401A0003",
            "name": "PidTagSentRepresentingFlags"
        },
        {
            "area": "Address Properties",
            "key": "0042001F",
            "name": "PidTagSentRepresentingName"
        },
        {
            "area": "Address Properties",
            "key": "003B0102",
            "name": "PidTagSentRepresentingSearchKey"
        },
        {
            "area": "Mail",
            "key": "5D02001F",
            "name": "PidTagSentRepresentingSmtpAddress"
        },
        {
            "area": "Logon Properties",
            "key": "66380102",
            "name": "PidTagSerializedReplidGuidMap"
        },
        {
            "area": "Address Properties",
            "key": "39FE001F",
            "name": "PidTagSmtpAddress"
        },
        {
            "area": "ExchangeAdministrative",
            "key": "67050003",
            "name": "PidTagSortLocaleId"
        },
        {
            "area": "Sync",
            "key": "65E00102",
            "name": "PidTagSourceKey"
        },
        {
            "area": "Address Book",
            "key": "8CC20102",
            "name": "PidTagSpokenName"
        },
        {
            "area": "MapiMailUser",
            "key": "3A48001F",
            "name": "PidTagSpouseName"
        },
        {
            "area": "MapiEnvelope",
            "key": "00600040",
            "name": "PidTagStartDate"
        },
        {
            "area": "Archive",
            "key": "301B0102",
            "name": "PidTagStartDateEtc"
        },
        {
            "area": "MapiMailUser",
            "key": "3A28001F",
            "name": "PidTagStateOrProvince"
        },
        {
            "area": "ID Properties",
            "key": "0FFB0102",
            "name": "PidTagStoreEntryId"
        },
        {
            "area": "MapiMessageStore",
            "key": "340E0003",
            "name": "PidTagStoreState"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "340D0003",
            "name": "PidTagStoreSupportMask"
        },
        {
            "area": "MapiMailUser",
            "key": "3A29001F",
            "name": "PidTagStreetAddress"
        },
        {
            "area": "MapiContainer",
            "key": "360A000B",
            "name": "PidTagSubfolders"
        },
        {
            "area": "General Message Properties",
            "key": "0037001F",
            "name": "PidTagSubject"
        },
        {
            "area": "General Message Properties",
            "key": "003D001F",
            "name": "PidTagSubjectPrefix"
        },
        {
            "area": "Email",
            "key": "0C1B001F",
            "name": "PidTagSupplementaryInfo"
        },
        {
            "area": "MapiMailUser",
            "key": "3A11001F",
            "name": "PidTagSurname"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0E2D0102",
            "name": "PidTagSwappedToDoData"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0E2C0102",
            "name": "PidTagSwappedToDoStore"
        },
        {
            "area": "ID Properties",
            "key": "30100102",
            "name": "PidTagTargetEntryId"
        },
        {
            "area": "MapiMailUser",
            "key": "3A4B001F",
            "name": "PidTagTelecommunicationsDeviceForDeafTelephoneNumber"
        },
        {
            "area": "MapiMailUser",
            "key": "3A2C001F",
            "name": "PidTagTelexNumber"
        },
        {
            "area": "MapiMailUser",
            "key": "3A2C1102",
            "name": "PidTagTelexNumber"
        },
        {
            "area": "Address Book",
            "key": "00010102",
            "name": "PidTagTemplateData"
        },
        {
            "area": "MapiAddressBook",
            "key": "39020102",
            "name": "PidTagTemplateid"
        },
        {
            "area": "Message Attachment Properties",
            "key": "371B001F",
            "name": "PidTagTextAttachmentCharset"
        },
        {
            "area": "Address Book",
            "key": "8C9E0102",
            "name": "PidTagThumbnailPhoto"
        },
        {
            "area": "MapiMailUser",
            "key": "3A17001F",
            "name": "PidTagTitle"
        },
        {
            "area": "MapiEnvelope",
            "key": "007F0102",
            "name": "PidTagTnefCorrelationKey"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0E2B0003",
            "name": "PidTagToDoItemFlags"
        },
        {
            "area": "Address Properties",
            "key": "3A20001F",
            "name": "PidTagTransmittableDisplayName"
        },
        {
            "area": "Email",
            "key": "007D001F",
            "name": "PidTagTransportMessageHeaders"
        },
        {
            "area": "MapiNonTransmittable",
            "key": "0E790003",
            "name": "PidTagTrustSender"
        },
        {
            "area": "MapiMailUser",
            "key": "3A220102",
            "name": "PidTagUserCertificate"
        },
        {
            "area": "ExchangeMessageStore",
            "key": "66190102",
            "name": "PidTagUserEntryId"
        },
        {
            "area": "MapiMailUser",
            "key": "3A701102",
            "name": "PidTagUserX509Certificate"
        },
        {
            "area": "MessageClassDefinedTransmittable",
            "key": "70010102",
            "name": "PidTagViewDescriptorBinary"
        },
        {
            "area": "MessageClassDefinedTransmittable",
            "key": "7006001F",
            "name": "PidTagViewDescriptorName"
        },
        {
            "area": "MessageClassDefinedTransmittable",
            "key": "7002001F",
            "name": "PidTagViewDescriptorStrings"
        },
        {
            "area": "Miscellaneous Properties",
            "key": "70070003",
            "name": "PidTagViewDescriptorVersion"
        },
        {
            "area": "Unified Messaging",
            "key": "6805001F",
            "name": "PidTagVoiceMessageAttachmentOrder"
        },
        {
            "area": "Unified Messaging",
            "key": "68010003",
            "name": "PidTagVoiceMessageDuration"
        },
        {
            "area": "Unified Messaging",
            "key": "6803001F",
            "name": "PidTagVoiceMessageSenderName"
        },
        {
            "area": "MapiMailUser",
            "key": "3A410040",
            "name": "PidTagWeddingAnniversary"
        },
        {
            "area": "Configuration",
            "key": "68540102",
            "name": "PidTagWlinkAddressBookEID"
        },
        {
            "area": "Configuration",
            "key": "68910102",
            "name": "PidTagWlinkAddressBookStoreEID"
        },
        {
            "area": "Configuration",
            "key": "68530003",
            "name": "PidTagWlinkCalendarColor"
        },
        {
            "area": "Configuration",
            "key": "68900102",
            "name": "PidTagWlinkClientID"
        },
        {
            "area": "Configuration",
            "key": "684C0102",
            "name": "PidTagWlinkEntryId"
        },
        {
            "area": "Configuration",
            "key": "684A0003",
            "name": "PidTagWlinkFlags"
        },
        {
            "area": "Configuration",
            "key": "684F0102",
            "name": "PidTagWlinkFolderType"
        },
        {
            "area": "Configuration",
            "key": "68500102",
            "name": "PidTagWlinkGroupClsid"
        },
        {
            "area": "Configuration",
            "key": "68420102",
            "name": "PidTagWlinkGroupHeaderID"
        },
        {
            "area": "Configuration",
            "key": "6851001F",
            "name": "PidTagWlinkGroupName"
        },
        {
            "area": "Configuration",
            "key": "684B0102",
            "name": "PidTagWlinkOrdinal"
        },
        {
            "area": "Configuration",
            "key": "684D0102",
            "name": "PidTagWlinkRecordKey"
        },
        {
            "area": "Configuration",
            "key": "68920003",
            "name": "PidTagWlinkROGroupType"
        },
        {
            "area": "Configuration",
            "key": "68470003",
            "name": "PidTagWlinkSaveStamp"
        },
        {
            "area": "Configuration",
            "key": "68520003",
            "name": "PidTagWlinkSection"
        },
        {
            "area": "Configuration",
            "key": "684E0102",
            "name": "PidTagWlinkStoreEntryId"
        },
        {
            "area": "Configuration",
            "key": "68490003",
            "name": "PidTagWlinkType"
        }
    ];
}
/**
 * Obtain a copy of a table for mapping from property type value to property type name.
 *
 * e.g.
 *
 * - `typeNames[0x0003]` returns `"PtypInteger32"`.
 * - `typeNames[0x001E]` returns `"PtypString8"`.
 * - `typeNames[0x001F]` returns `"PtypString"`.
 * - `typeNames[0x0102]` returns `"PtypBinary"`.
 *
 * @see [[MS-OXCDATA]: Property Data Types | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxcdata/0c77892e-288e-435a-9c49-be1c20c7afdb)
 */
function getTypeNames() {
    return {
        0x0002: 'PtypInteger16',
        0x0003: 'PtypInteger32',
        0x0004: 'PtypFloating32',
        0x0005: 'PtypFloating64',
        0x0006: 'PtypCurrency',
        0x0007: 'PtypFloatingTime',
        0x000A: 'PtypErrorCode',
        0x000B: 'PtypBoolean',
        0x0014: 'PtypInteger64',
        0x001F: 'PtypString',
        0x001E: 'PtypString8',
        0x0040: 'PtypTime',
        0x0048: 'PtypGuid',
        0x00FB: 'PtypServerId',
        0x00FD: 'PtypRestriction',
        0x00FE: 'PtypRuleAction',
        0x0102: 'PtypBinary',
        0x1002: 'PtypMultipleInteger16',
        0x1003: 'PtypMultipleInteger32',
        0x1004: 'PtypMultipleFloating32',
        0x1005: 'PtypMultipleFloating64',
        0x1006: 'PtypMultipleCurrency',
        0x1007: 'PtypMultipleFloatingTime',
        0x1014: 'PtypMultipleInteger64',
        0x101F: 'PtypMultipleString',
        0x101E: 'PtypMultipleString8',
        0x1040: 'PtypMultipleTime',
        0x1048: 'PtypMultipleGuid',
        0x1102: 'PtypMultipleBinary',
        0x0000: 'PtypUnspecified',
        0x0001: 'PtypNull',
        0x000D: 'PtypObject',
    };
}
/**
 * Obtain a copy of a table to convert from [LCID](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-lcid/70feba9f-294e-491e-b6eb-56532684c37f)
 * to [ANSICodePage](https://docs.microsoft.com/en-us/dotnet/api/system.globalization.textinfo.ansicodepage?view=net-5.0) list.
 *
 * e.g.
 *
 * - `lcidToAnsiCodePages[0x0409]` will return `[1252]` (en-US)
 * - `lcidToAnsiCodePages[0x0411]` will return `[932]` (ja-JP)
 */
function getLcidToAnsiCodePages() {
    return {
        1: [1256], // LCID 0x0001: (ar)
        2: [1251], // LCID 0x0002: (bg)
        3: [1252], // LCID 0x0003: (ca)
        4: [936], // LCID 0x0004: (zh-Hans, zh-Hans)
        5: [1250], // LCID 0x0005: (cs)
        6: [1252], // LCID 0x0006: (da)
        7: [1252], // LCID 0x0007: (de)
        8: [1253], // LCID 0x0008: (el)
        9: [1252], // LCID 0x0009: (en)
        10: [1252], // LCID 0x000a: (es)
        11: [1252], // LCID 0x000b: (fi)
        12: [1252], // LCID 0x000c: (fr)
        13: [1255], // LCID 0x000d: (he)
        14: [1250], // LCID 0x000e: (hu)
        15: [1252], // LCID 0x000f: (is)
        16: [1252], // LCID 0x0010: (it)
        17: [932], // LCID 0x0011: (ja)
        18: [949], // LCID 0x0012: (ko)
        19: [1252], // LCID 0x0013: (nl)
        20: [1252], // LCID 0x0014: (no)
        21: [1250], // LCID 0x0015: (pl)
        22: [1252], // LCID 0x0016: (pt)
        23: [1252], // LCID 0x0017: (rm)
        24: [1250], // LCID 0x0018: (ro)
        25: [1251], // LCID 0x0019: (ru)
        26: [1250], // LCID 0x001a: (hr)
        27: [1250], // LCID 0x001b: (sk)
        28: [1250], // LCID 0x001c: (sq)
        29: [1252], // LCID 0x001d: (sv)
        30: [874], // LCID 0x001e: (th)
        31: [1254], // LCID 0x001f: (tr)
        32: [1256], // LCID 0x0020: (ur)
        33: [1252], // LCID 0x0021: (id)
        34: [1251], // LCID 0x0022: (uk)
        35: [1251], // LCID 0x0023: (be)
        36: [1250], // LCID 0x0024: (sl)
        37: [1257], // LCID 0x0025: (et)
        38: [1257], // LCID 0x0026: (lv)
        39: [1257], // LCID 0x0027: (lt)
        40: [1251], // LCID 0x0028: (tg)
        41: [1256], // LCID 0x0029: (fa)
        42: [1258], // LCID 0x002a: (vi)
        44: [1254], // LCID 0x002c: (az)
        45: [1252], // LCID 0x002d: (eu)
        46: [1252], // LCID 0x002e: (hsb)
        47: [1251], // LCID 0x002f: (mk)
        50: [1252], // LCID 0x0032: (tn)
        52: [1252], // LCID 0x0034: (xh)
        53: [1252], // LCID 0x0035: (zu)
        54: [1252], // LCID 0x0036: (af)
        56: [1252], // LCID 0x0038: (fo)
        59: [1252], // LCID 0x003b: (se)
        60: [1252], // LCID 0x003c: (ga)
        62: [1252], // LCID 0x003e: (ms)
        64: [1251], // LCID 0x0040: (ky)
        65: [1252], // LCID 0x0041: (sw)
        66: [1250], // LCID 0x0042: (tk)
        67: [1254], // LCID 0x0043: (uz)
        68: [1251], // LCID 0x0044: (tt)
        80: [1251], // LCID 0x0050: (mn)
        82: [1252], // LCID 0x0052: (cy)
        86: [1252], // LCID 0x0056: (gl)
        89: [1256], // LCID 0x0059: (sd)
        93: [1252], // LCID 0x005d: (iu)
        95: [1252], // LCID 0x005f: (tzm)
        98: [1252], // LCID 0x0062: (fy)
        100: [1252], // LCID 0x0064: (fil)
        102: [1252], // LCID 0x0066: (bin)
        103: [1252], // LCID 0x0067: (ff)
        104: [1252], // LCID 0x0068: (ha)
        105: [1252], // LCID 0x0069: (ibb)
        106: [1252], // LCID 0x006a: (yo)
        107: [1252], // LCID 0x006b: (quz)
        108: [1252], // LCID 0x006c: (nso)
        109: [1251], // LCID 0x006d: (ba)
        110: [1252], // LCID 0x006e: (lb)
        111: [1252], // LCID 0x006f: (kl)
        112: [1252], // LCID 0x0070: (ig)
        113: [1252], // LCID 0x0071: (kr)
        116: [1252], // LCID 0x0074: (gn)
        117: [1252], // LCID 0x0075: (haw)
        118: [1252], // LCID 0x0076: (la)
        121: [1252], // LCID 0x0079: (pap)
        122: [1252], // LCID 0x007a: (arn)
        124: [1252], // LCID 0x007c: (moh)
        126: [1252], // LCID 0x007e: (br)
        127: [1252], // LCID 0x007f: ()
        128: [1256], // LCID 0x0080: (ug)
        130: [1252], // LCID 0x0082: (oc)
        131: [1252], // LCID 0x0083: (co)
        132: [1252], // LCID 0x0084: (gsw)
        133: [1251], // LCID 0x0085: (sah)
        134: [1252], // LCID 0x0086: (quc)
        135: [1252], // LCID 0x0087: (rw)
        136: [1252], // LCID 0x0088: (wo)
        140: [1256], // LCID 0x008c: (prs)
        145: [1252], // LCID 0x0091: (gd)
        146: [1256], // LCID 0x0092: (ku)
        1025: [1256], // LCID 0x0401: (ar-SA)
        1026: [1251], // LCID 0x0402: (bg-BG)
        1027: [1252], // LCID 0x0403: (ca-ES)
        1028: [950], // LCID 0x0404: (zh-TW)
        1029: [1250], // LCID 0x0405: (cs-CZ)
        1030: [1252], // LCID 0x0406: (da-DK)
        1031: [1252], // LCID 0x0407: (de-DE)
        1032: [1253], // LCID 0x0408: (el-GR)
        1033: [1252], // LCID 0x0409: (en-US)
        1035: [1252], // LCID 0x040b: (fi-FI)
        1036: [1252], // LCID 0x040c: (fr-FR)
        1037: [1255], // LCID 0x040d: (he-IL)
        1038: [1250], // LCID 0x040e: (hu-HU)
        1039: [1252], // LCID 0x040f: (is-IS)
        1040: [1252], // LCID 0x0410: (it-IT)
        1041: [932], // LCID 0x0411: (ja-JP)
        1042: [949], // LCID 0x0412: (ko-KR)
        1043: [1252], // LCID 0x0413: (nl-NL)
        1044: [1252], // LCID 0x0414: (nb-NO)
        1045: [1250], // LCID 0x0415: (pl-PL)
        1046: [1252], // LCID 0x0416: (pt-BR)
        1047: [1252], // LCID 0x0417: (rm-CH)
        1048: [1250], // LCID 0x0418: (ro-RO)
        1049: [1251], // LCID 0x0419: (ru-RU)
        1050: [1250], // LCID 0x041a: (hr-HR)
        1051: [1250], // LCID 0x041b: (sk-SK)
        1052: [1250], // LCID 0x041c: (sq-AL)
        1053: [1252], // LCID 0x041d: (sv-SE)
        1054: [874], // LCID 0x041e: (th-TH)
        1055: [1254], // LCID 0x041f: (tr-TR)
        1056: [1256], // LCID 0x0420: (ur-PK)
        1057: [1252], // LCID 0x0421: (id-ID)
        1058: [1251], // LCID 0x0422: (uk-UA)
        1059: [1251], // LCID 0x0423: (be-BY)
        1060: [1250], // LCID 0x0424: (sl-SI)
        1061: [1257], // LCID 0x0425: (et-EE)
        1062: [1257], // LCID 0x0426: (lv-LV)
        1063: [1257], // LCID 0x0427: (lt-LT)
        1064: [1251], // LCID 0x0428: (tg-Cyrl-TJ)
        1065: [1256], // LCID 0x0429: (fa-IR)
        1066: [1258], // LCID 0x042a: (vi-VN)
        1068: [1254], // LCID 0x042c: (az-Latn-AZ)
        1069: [1252], // LCID 0x042d: (eu-ES)
        1070: [1252], // LCID 0x042e: (hsb-DE)
        1071: [1251], // LCID 0x042f: (mk-MK)
        1074: [1252], // LCID 0x0432: (tn-ZA)
        1076: [1252], // LCID 0x0434: (xh-ZA)
        1077: [1252], // LCID 0x0435: (zu-ZA)
        1078: [1252], // LCID 0x0436: (af-ZA)
        1080: [1252], // LCID 0x0438: (fo-FO)
        1083: [1252], // LCID 0x043b: (se-NO)
        1086: [1252], // LCID 0x043e: (ms-MY)
        1088: [1251], // LCID 0x0440: (ky-KG)
        1089: [1252], // LCID 0x0441: (sw-KE)
        1090: [1250], // LCID 0x0442: (tk-TM)
        1091: [1254], // LCID 0x0443: (uz-Latn-UZ)
        1092: [1251], // LCID 0x0444: (tt-RU)
        1104: [1251], // LCID 0x0450: (mn-MN)
        1106: [1252], // LCID 0x0452: (cy-GB)
        1110: [1252], // LCID 0x0456: (gl-ES)
        1119: [1256], // LCID 0x045f: (tzm-Arab-MA)
        1122: [1252], // LCID 0x0462: (fy-NL)
        1124: [1252], // LCID 0x0464: (fil-PH)
        1126: [1252], // LCID 0x0466: (bin-NG)
        1127: [1252], // LCID 0x0467: (ff-Latn-NG)
        1128: [1252], // LCID 0x0468: (ha-Latn-NG)
        1129: [1252], // LCID 0x0469: (ibb-NG)
        1130: [1252], // LCID 0x046a: (yo-NG)
        1131: [1252], // LCID 0x046b: (quz-BO)
        1132: [1252], // LCID 0x046c: (nso-ZA)
        1133: [1251], // LCID 0x046d: (ba-RU)
        1134: [1252], // LCID 0x046e: (lb-LU)
        1135: [1252], // LCID 0x046f: (kl-GL)
        1136: [1252], // LCID 0x0470: (ig-NG)
        1137: [1252], // LCID 0x0471: (kr-Latn-NG)
        1140: [1252], // LCID 0x0474: (gn-PY)
        1141: [1252], // LCID 0x0475: (haw-US)
        1142: [1252], // LCID 0x0476: (la-001)
        1145: [1252], // LCID 0x0479: (pap-029)
        1146: [1252], // LCID 0x047a: (arn-CL)
        1148: [1252], // LCID 0x047c: (moh-CA)
        1150: [1252], // LCID 0x047e: (br-FR)
        1152: [1256], // LCID 0x0480: (ug-CN)
        1154: [1252], // LCID 0x0482: (oc-FR)
        1155: [1252], // LCID 0x0483: (co-FR)
        1156: [1252], // LCID 0x0484: (gsw-FR)
        1157: [1251], // LCID 0x0485: (sah-RU)
        1158: [1252], // LCID 0x0486: (quc-Latn-GT)
        1159: [1252], // LCID 0x0487: (rw-RW)
        1160: [1252], // LCID 0x0488: (wo-SN)
        1164: [1256], // LCID 0x048c: (prs-AF)
        1169: [1252], // LCID 0x0491: (gd-GB)
        1170: [1256], // LCID 0x0492: (ku-Arab-IQ)
        2049: [1256], // LCID 0x0801: (ar-IQ)
        2051: [1252], // LCID 0x0803: (ca-ES-valencia)
        2052: [936], // LCID 0x0804: (zh-CN)
        2055: [1252], // LCID 0x0807: (de-CH)
        2057: [1252], // LCID 0x0809: (en-GB)
        2058: [1252], // LCID 0x080a: (es-MX)
        2060: [1252], // LCID 0x080c: (fr-BE)
        2064: [1252], // LCID 0x0810: (it-CH)
        2067: [1252], // LCID 0x0813: (nl-BE)
        2068: [1252], // LCID 0x0814: (nn-NO)
        2070: [1252], // LCID 0x0816: (pt-PT)
        2072: [1250], // LCID 0x0818: (ro-MD)
        2073: [1251], // LCID 0x0819: (ru-MD)
        2077: [1252], // LCID 0x081d: (sv-FI)
        2080: [1256], // LCID 0x0820: (ur-IN)
        2092: [1251], // LCID 0x082c: (az-Cyrl-AZ)
        2094: [1252], // LCID 0x082e: (dsb-DE)
        2098: [1252], // LCID 0x0832: (tn-BW)
        2107: [1252], // LCID 0x083b: (se-SE)
        2108: [1252], // LCID 0x083c: (ga-IE)
        2110: [1252], // LCID 0x083e: (ms-BN)
        2115: [1251], // LCID 0x0843: (uz-Cyrl-UZ)
        2118: [1256], // LCID 0x0846: (pa-Arab-PK)
        2137: [1256], // LCID 0x0859: (sd-Arab-PK)
        2141: [1252], // LCID 0x085d: (iu-Latn-CA)
        2143: [1252], // LCID 0x085f: (tzm-Latn-DZ)
        2151: [1252], // LCID 0x0867: (ff-Latn-SN)
        2155: [1252], // LCID 0x086b: (quz-EC)
        3073: [1256], // LCID 0x0c01: (ar-EG)
        3076: [950], // LCID 0x0c04: (zh-HK)
        3079: [1252], // LCID 0x0c07: (de-AT)
        3081: [1252], // LCID 0x0c09: (en-AU)
        3082: [1252], // LCID 0x0c0a: (es-ES)
        3084: [1252], // LCID 0x0c0c: (fr-CA)
        3131: [1252], // LCID 0x0c3b: (se-FI)
        3179: [1252], // LCID 0x0c6b: (quz-PE)
        4096: [1252, 1256, 1251, 1250, 936, 1253, 1254], // LCID 0x1000: (af-NA, ca-AD, ca-FR, ca-IT, da-GL, de-BE, en-001, en-AG, en-AI, en-AS, en-BB, en-BE, en-BM, en-BS, en-BW, en-CC, en-CK, en-CM, en-CX, en-DM, en-ER, en-FJ, en-FK, en-FM, en-GD, en-GG, en-GH, en-GI, en-GM, en-GU, en-GY, en-IM, en-IO, en-JE, en-KE, en-KI, en-KN, en-KY, en-LC, en-LR, en-LS, en-MG, en-MH, en-MO, en-MP, en-MS, en-MT, en-MU, en-MW, en-NA, en-NF, en-NG, en-NR, en-NU, en-PG, en-PK, en-PN, en-PR, en-PW, en-RW, en-SB, en-SC, en-SD, en-SH, en-SL, en-SS, en-SX, en-SZ, en-TC, en-TK, en-TO, en-TV, en-TZ, en-UG, en-UM, en-VC, en-VG, en-VI, en-VU, en-WS, en-ZM, es-GQ, es-PH, ff-Latn-CM, ff-Latn-GN, ff-Latn-MR, fr-BF, fr-BI, fr-BJ, fr-BL, fr-CF, fr-CG, fr-DJ, fr-DZ, fr-GA, fr-GF, fr-GN, fr-GP, fr-GQ, fr-KM, fr-MF, fr-MG, fr-MQ, fr-MR, fr-MU, fr-NC, fr-NE, fr-PF, fr-PM, fr-RW, fr-SC, fr-SY, fr-TD, fr-TG, fr-TN, fr-VU, fr-WF, fr-YT, gsw-CH, gsw-LI, ha-Latn-GH, ha-Latn-NE, it-SM, jv, jv-Java, jv-Java-ID, jv-Latn, jv-Latn-ID, kr-Latn, ms-SG, nb-SJ, nl-AW, nl-BQ, nl-CW, nl-SR, nl-SX, pt-AO, pt-CV, pt-GW, pt-MO, pt-MZ, pt-ST, pt-TL, sv-AX, sw-CD, sw-TZ, sw-UG, yo-BJ),(ar-001, ar-DJ, ar-ER, ar-IL, ar-KM, ar-MR, ar-PS, ar-SD, ar-SO, ar-SS, ar-TD, tzm-Arab),(ru-BY, ru-KG, ru-KZ, ru-UA, sr-Cyrl-XK),(sq-MK, sq-XK, sr-Latn-XK),(zh-Hans-HK, zh-Hans-MO),(el-CY),(tr-CY)
        4097: [1256], // LCID 0x1001: (ar-LY)
        4100: [936], // LCID 0x1004: (zh-SG)
        4103: [1252], // LCID 0x1007: (de-LU)
        4105: [1252], // LCID 0x1009: (en-CA)
        4106: [1252], // LCID 0x100a: (es-GT)
        4108: [1252], // LCID 0x100c: (fr-CH)
        4122: [1250], // LCID 0x101a: (hr-BA)
        4155: [1252], // LCID 0x103b: (smj-NO)
        5121: [1256], // LCID 0x1401: (ar-DZ)
        5124: [950], // LCID 0x1404: (zh-MO)
        5127: [1252], // LCID 0x1407: (de-LI)
        5129: [1252], // LCID 0x1409: (en-NZ)
        5130: [1252], // LCID 0x140a: (es-CR)
        5132: [1252], // LCID 0x140c: (fr-LU)
        5146: [1250], // LCID 0x141a: (bs-Latn-BA)
        5179: [1252], // LCID 0x143b: (smj-SE)
        6145: [1256], // LCID 0x1801: (ar-MA)
        6153: [1252], // LCID 0x1809: (en-IE)
        6154: [1252], // LCID 0x180a: (es-PA)
        6156: [1252], // LCID 0x180c: (fr-MC)
        6170: [1250], // LCID 0x181a: (sr-Latn-BA)
        6203: [1252], // LCID 0x183b: (sma-NO)
        7169: [1256], // LCID 0x1c01: (ar-TN)
        7177: [1252], // LCID 0x1c09: (en-ZA)
        7178: [1252], // LCID 0x1c0a: (es-DO)
        7180: [1252], // LCID 0x1c0c: (fr-029)
        7194: [1251], // LCID 0x1c1a: (sr-Cyrl-BA)
        7227: [1252], // LCID 0x1c3b: (sma-SE)
        8193: [1256], // LCID 0x2001: (ar-OM)
        8201: [1252], // LCID 0x2009: (en-JM)
        8202: [1252], // LCID 0x200a: (es-VE)
        8204: [1252], // LCID 0x200c: (fr-RE)
        8218: [1251], // LCID 0x201a: (bs-Cyrl-BA)
        8251: [1252], // LCID 0x203b: (sms-FI)
        9217: [1256], // LCID 0x2401: (ar-YE)
        9225: [1252], // LCID 0x2409: (en-029)
        9226: [1252], // LCID 0x240a: (es-CO)
        9228: [1252], // LCID 0x240c: (fr-CD)
        9242: [1250], // LCID 0x241a: (sr-Latn-RS)
        9275: [1252], // LCID 0x243b: (smn-FI)
        10241: [1256], // LCID 0x2801: (ar-SY)
        10249: [1252], // LCID 0x2809: (en-BZ)
        10250: [1252], // LCID 0x280a: (es-PE)
        10252: [1252], // LCID 0x280c: (fr-SN)
        10266: [1251], // LCID 0x281a: (sr-Cyrl-RS)
        11265: [1256], // LCID 0x2c01: (ar-JO)
        11273: [1252], // LCID 0x2c09: (en-TT)
        11274: [1252], // LCID 0x2c0a: (es-AR)
        11276: [1252], // LCID 0x2c0c: (fr-CM)
        11290: [1250], // LCID 0x2c1a: (sr-Latn-ME)
        12289: [1256], // LCID 0x3001: (ar-LB)
        12297: [1252], // LCID 0x3009: (en-ZW)
        12298: [1252], // LCID 0x300a: (es-EC)
        12300: [1252], // LCID 0x300c: (fr-CI)
        12314: [1251], // LCID 0x301a: (sr-Cyrl-ME)
        13313: [1256], // LCID 0x3401: (ar-KW)
        13321: [1252], // LCID 0x3409: (en-PH)
        13322: [1252], // LCID 0x340a: (es-CL)
        13324: [1252], // LCID 0x340c: (fr-ML)
        14337: [1256], // LCID 0x3801: (ar-AE)
        14345: [1252], // LCID 0x3809: (en-ID)
        14346: [1252], // LCID 0x380a: (es-UY)
        14348: [1252], // LCID 0x380c: (fr-MA)
        15361: [1256], // LCID 0x3c01: (ar-BH)
        15369: [1252], // LCID 0x3c09: (en-HK)
        15370: [1252], // LCID 0x3c0a: (es-PY)
        15372: [1252], // LCID 0x3c0c: (fr-HT)
        16385: [1256], // LCID 0x4001: (ar-QA)
        16393: [1252], // LCID 0x4009: (en-IN)
        16394: [1252], // LCID 0x400a: (es-BO)
        17417: [1252], // LCID 0x4409: (en-MY)
        17418: [1252], // LCID 0x440a: (es-SV)
        18441: [1252], // LCID 0x4809: (en-SG)
        18442: [1252], // LCID 0x480a: (es-HN)
        19466: [1252], // LCID 0x4c0a: (es-NI)
        20490: [1252], // LCID 0x500a: (es-PR)
        21514: [1252], // LCID 0x540a: (es-US)
        22538: [1252], // LCID 0x580a: (es-419)
        23562: [1252], // LCID 0x5c0a: (es-CU)
        25626: [1251], // LCID 0x641a: (bs-Cyrl)
        26650: [1250], // LCID 0x681a: (bs-Latn)
        27674: [1251], // LCID 0x6c1a: (sr-Cyrl)
        28698: [1250], // LCID 0x701a: (sr-Latn)
        28731: [1252], // LCID 0x703b: (smn)
        29740: [1251], // LCID 0x742c: (az-Cyrl)
        29755: [1252], // LCID 0x743b: (sms)
        30724: [936], // LCID 0x7804: (zh)
        30740: [1252], // LCID 0x7814: (nn)
        30746: [1250], // LCID 0x781a: (bs)
        30764: [1254], // LCID 0x782c: (az-Latn)
        30779: [1252], // LCID 0x783b: (sma)
        30787: [1251], // LCID 0x7843: (uz-Cyrl)
        30800: [1251], // LCID 0x7850: (mn-Cyrl)
        31748: [950], // LCID 0x7c04: (zh-Hant, zh-Hant)
        31764: [1252], // LCID 0x7c14: (nb)
        31770: [1250], // LCID 0x7c1a: (sr)
        31784: [1251], // LCID 0x7c28: (tg-Cyrl)
        31790: [1252], // LCID 0x7c2e: (dsb)
        31803: [1252], // LCID 0x7c3b: (smj)
        31811: [1254], // LCID 0x7c43: (uz-Latn)
        31814: [1256], // LCID 0x7c46: (pa-Arab)
        31833: [1256], // LCID 0x7c59: (sd-Arab)
        31837: [1252], // LCID 0x7c5d: (iu-Latn)
        31839: [1252], // LCID 0x7c5f: (tzm-Latn)
        31847: [1252], // LCID 0x7c67: (ff-Latn)
        31848: [1252], // LCID 0x7c68: (ha-Latn)
        31878: [1252], // LCID 0x7c86: (quc-Latn)
        31890: [1256], // LCID 0x7c92: (ku-Arab)
    };
}

    },
    "msgreader/EntryStreamParser": function (module, exports, require) {
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.parse = parse;
var DataStream_1 = __importDefault(require("./DataStream"));
/**
 * @internal
 */
function parse(array) {
    var ds = new DataStream_1.default(array, 0, DataStream_1.default.LITTLE_ENDIAN);
    var ret = [];
    while (!ds.isEof()) {
        var key = ds.readUint32();
        var low = ds.readUint16();
        var hi = ds.readUint16();
        ret.push({
            key: key,
            isStringProperty: (low & 1) != 0,
            guidIndex: (low >> 1) & 32767,
            propertyIndex: hi,
        });
    }
    return ret;
}

    },
    "msgreader/MsgReader": function (module, exports, require) {
"use strict";
/* Copyright 2016 Yury Karpovich
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
/*
 MSG Reader
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OverrideFlags = exports.EndType = exports.CalendarType = exports.PatternType = exports.RecurFrequency = void 0;
var const_1 = __importDefault(require("./const"));
var DataStream_1 = __importDefault(require("./DataStream"));
var Reader_1 = require("./Reader");
var Burner_1 = require("./Burner");
var utils_1 = require("./utils");
var EntryStreamParser_1 = require("./EntryStreamParser");
var VerbStreamParser_1 = require("./VerbStreamParser");
var TZDEFINITIONParser_1 = require("./TZDEFINITIONParser");
var TZREGParser_1 = require("./TZREGParser");
var AppointmentRecurParser_1 = require("./AppointmentRecurParser");
var AppointmentRecurParser_2 = require("./AppointmentRecurParser");
Object.defineProperty(exports, "RecurFrequency", { enumerable: true, get: function () { return AppointmentRecurParser_2.RecurFrequency; } });
Object.defineProperty(exports, "PatternType", { enumerable: true, get: function () { return AppointmentRecurParser_2.PatternType; } });
Object.defineProperty(exports, "CalendarType", { enumerable: true, get: function () { return AppointmentRecurParser_2.CalendarType; } });
Object.defineProperty(exports, "EndType", { enumerable: true, get: function () { return AppointmentRecurParser_2.EndType; } });
Object.defineProperty(exports, "OverrideFlags", { enumerable: true, get: function () { return AppointmentRecurParser_2.OverrideFlags; } });
/**
 * CONST.MSG.PROP.TYPE_ENUM
 */
var TypeEnum;
(function (TypeEnum) {
    TypeEnum[TypeEnum["DIRECTORY"] = 1] = "DIRECTORY";
    TypeEnum[TypeEnum["DOCUMENT"] = 2] = "DOCUMENT";
    TypeEnum[TypeEnum["ROOT"] = 5] = "ROOT";
})(TypeEnum || (TypeEnum = {}));
var KeyType;
(function (KeyType) {
    KeyType[KeyType["root"] = 0] = "root";
    KeyType[KeyType["toSub"] = 1] = "toSub";
    KeyType[KeyType["named"] = 2] = "named";
})(KeyType || (KeyType = {}));
function fileTimeToUnixEpoch(time) {
    return (time - 116444736000000000) / 10000;
}
function removeTrailingNull(text) {
    var index = text.indexOf("\0");
    if (index !== -1) {
        return text.substring(0, index);
    }
    return text;
}
/**
 * The core implementation of MsgReader
 */
var MsgReader = /** @class */ (function () {
    function MsgReader(arrayBuffer) {
        this.reader = new Reader_1.Reader(arrayBuffer);
    }
    MsgReader.prototype.decodeField = function (fieldClass, fieldType, provider, ansiEncoding, insideProps) {
        var array = provider();
        var ds = new DataStream_1.default(array, 0, DataStream_1.default.LITTLE_ENDIAN);
        var key = const_1.default.MSG.FIELD.FULL_NAME_MAPPING["".concat(fieldClass).concat(fieldType)]
            || const_1.default.MSG.FIELD.NAME_MAPPING[fieldClass];
        var keyType = KeyType.root;
        var propertySet = undefined;
        var propertyLid = undefined;
        var classValue = parseInt("0x".concat(fieldClass));
        if (classValue >= 0x8000) {
            var keyed = this.privatePidToKeyed[classValue];
            if (keyed) {
                if (keyed.useName) {
                    key = keyed.name;
                    keyType = KeyType.named;
                }
                else {
                    propertySet = keyed.propertySet;
                    propertyLid = (0, utils_1.toHex4)(keyed.propertyLid);
                    var lidDict = const_1.default.MSG.FIELD.PIDLID_MAPPING[keyed.propertySet];
                    if (lidDict !== undefined) {
                        var prop = lidDict[keyed.propertyLid];
                        if (prop !== undefined) {
                            if (prop.dispid !== undefined) {
                                key = prop.dispid; // e.g. `votingResponse`
                                keyType = KeyType.root;
                            }
                            else {
                                key = prop.id; // e.g. `PidLidVerbStream` listed in SomeParsedOxProps
                                keyType = KeyType.toSub;
                            }
                        }
                    }
                }
            }
        }
        var value = array;
        var skip = false;
        var decodeAs = const_1.default.MSG.FIELD.TYPE_MAPPING[fieldType];
        if (0) { }
        else if (decodeAs === "string") {
            value = removeTrailingNull(ds.readString(array.length, ansiEncoding));
            skip = insideProps;
        }
        else if (decodeAs === "unicode") {
            value = removeTrailingNull(ds.readUCS2String(array.length / 2));
            skip = insideProps;
        }
        else if (decodeAs === "binary") {
            skip = insideProps;
        }
        else if (decodeAs === "integer") {
            value = ds.readUint32();
        }
        else if (decodeAs === "boolean") {
            value = ds.readUint16() ? true : false;
        }
        else if (decodeAs === "time") {
            var lo = ds.readUint32();
            var fileTime = lo + (4294967296.0 * ds.readUint32());
            value = new Date(fileTimeToUnixEpoch(fileTime)).toUTCString();
        }
        if (skip) {
            key = undefined;
        }
        if (0) { }
        else if (key === "PidLidVerbStream") {
            key = "votingOptions";
            keyType = KeyType.root;
            value = (0, VerbStreamParser_1.parse)(ds);
        }
        else if (false
            || key === "apptTZDefStartDisplay"
            || key === "apptTZDefEndDisplay"
            || key === "apptTZDefRecur") {
            keyType = KeyType.root;
            value = (0, TZDEFINITIONParser_1.parse)(ds);
        }
        else if (key === "timeZoneStruct") {
            value = (0, TZREGParser_1.parse)(ds);
        }
        else if (key === "apptRecur") {
            try {
                value = (0, AppointmentRecurParser_1.parse)(ds, ansiEncoding);
            }
            catch (ex) {
                console.debug(ex);
                // drop this data
                key = undefined;
            }
        }
        else if (key === "recipType") {
            var MAPI_TO = 1;
            var MAPI_CC = 2;
            var MAPI_BCC = 3;
            if (0) { }
            else if (value === MAPI_TO) {
                value = "to";
            }
            else if (value === MAPI_CC) {
                value = "cc";
            }
            else if (value === MAPI_BCC) {
                value = "bcc";
            }
        }
        else if (key === "globalAppointmentID") {
            value = (0, utils_1.bin2HexUpper)(ds);
        }
        var propertyTag = "".concat(fieldClass).concat(fieldType);
        return { key: key, keyType: keyType, value: value, notForRawProp: skip, propertyTag: propertyTag, propertySet: propertySet, propertyLid: propertyLid, };
    };
    MsgReader.prototype.fieldsDataDocument = function (parserConfig, documentProperty, fields) {
        var value = documentProperty.name.substring(12).toLowerCase();
        var fieldClass = value.substring(0, 4);
        var fieldType = value.substring(4, 8);
        parserConfig.propertyObserver && parserConfig.propertyObserver(fields, parseInt(value.substring(0, 8), 16), documentProperty.provider());
        if (fieldClass == const_1.default.MSG.FIELD.CLASS_MAPPING.ATTACHMENT_DATA) {
            // attachment specific info
            fields.dataId = documentProperty.dataId;
            fields.contentLength = documentProperty.length;
        }
        else {
            this.setDecodedFieldTo(parserConfig, fields, this.decodeField(fieldClass, fieldType, documentProperty.provider, parserConfig.ansiEncoding, false));
        }
    };
    MsgReader.prototype.setDecodedFieldTo = function (parserConfig, fields, pair) {
        var key = pair.key, keyType = pair.keyType, value = pair.value;
        if (key !== undefined) {
            if (keyType === KeyType.root) {
                fields[key] = value;
            }
        }
        if (parserConfig.includeRawProps === true) {
            fields.rawProps = fields.rawProps || [];
            if (!pair.notForRawProp) {
                fields.rawProps.push({
                    propertyTag: pair.propertyTag,
                    propertySet: pair.propertySet,
                    propertyLid: pair.propertyLid,
                    propertyName: (pair.keyType === KeyType.named) ? pair.key : undefined,
                    value: value,
                });
            }
        }
    };
    MsgReader.prototype.getFieldType = function (fieldProperty) {
        var value = fieldProperty.name.substring(12).toLowerCase();
        return value.substring(4, 8);
    };
    MsgReader.prototype.fieldsDataDirInner = function (parserConfig, dirProperty, rootFolder, fields) {
        var _this = this;
        if (dirProperty.name.indexOf(const_1.default.MSG.FIELD.PREFIX.ATTACHMENT) == 0) {
            // attachment
            var attachmentField = {
                dataType: "attachment",
            };
            fields.attachments.push(attachmentField);
            this.fieldsDataDir(parserConfig, dirProperty, rootFolder, attachmentField, "attachment");
        }
        else if (dirProperty.name.indexOf(const_1.default.MSG.FIELD.PREFIX.RECIPIENT) == 0) {
            // recipient
            var recipientField = {
                dataType: "recipient",
            };
            fields.recipients.push(recipientField);
            this.fieldsDataDir(parserConfig, dirProperty, rootFolder, recipientField, "recip");
        }
        else if (dirProperty.name.indexOf(const_1.default.MSG.FIELD.PREFIX.NAMEID) == 0) {
            // unknown, read
            this.fieldsNameIdDir(parserConfig, dirProperty, rootFolder, fields);
        }
        else {
            // other dir
            var childFieldType = this.getFieldType(dirProperty);
            if (childFieldType != const_1.default.MSG.FIELD.DIR_TYPE.INNER_MSG) {
                // ignore
            }
            else {
                var innerMsgContentFields = {
                    dataType: "msg",
                    attachments: [],
                    recipients: [],
                };
                this.fieldsDataDir(parserConfig, dirProperty, rootFolder, innerMsgContentFields, "sub");
                fields.innerMsgContentFields = innerMsgContentFields;
                fields.innerMsgContent = true;
                fields.folderId = dirProperty.dataId;
                this.innerMsgBurners[dirProperty.dataId] = function () { return _this.burnMsg(dirProperty, rootFolder); };
            }
        }
    };
    MsgReader.prototype.burnMsg = function (folder, rootFolder) {
        var entries = [
            {
                name: "Root Entry",
                type: TypeEnum.ROOT,
                children: [],
                length: 0,
            }
        ];
        this.registerFolder(entries, 0, folder, rootFolder, 0);
        return (0, Burner_1.burn)(entries);
    };
    MsgReader.prototype.registerFolder = function (entries, index, folder, rootFolder, depth) {
        var _loop_1 = function (set) {
            var provider = set.provider, length_1 = set.length;
            if (depth === 0 && set.name === "__properties_version1.0") {
                var src = provider();
                var dst_1 = new Uint8Array(src.length + 8);
                dst_1.set(src.subarray(0, 24), 0);
                dst_1.set(src.subarray(24), 32);
                provider = function () { return dst_1; };
                length_1 = dst_1.length;
            }
            var subIndex = entries.length;
            entries[index].children.push(subIndex);
            entries.push({
                name: set.name,
                type: TypeEnum.DOCUMENT,
                binaryProvider: provider,
                length: length_1,
            });
        };
        for (var _i = 0, _a = folder.fileNameSets(); _i < _a.length; _i++) {
            var set = _a[_i];
            _loop_1(set);
        }
        if (depth === 0) {
            // include root `__nameid_version1.0` folder.
            var sources = rootFolder.subFolders()
                .filter(function (it) { return it.name === const_1.default.MSG.FIELD.PREFIX.NAMEID; });
            for (var _b = 0, sources_1 = sources; _b < sources_1.length; _b++) {
                var source = sources_1[_b];
                var subIndex = entries.length;
                entries[index].children.push(subIndex);
                entries.push({
                    name: source.name,
                    type: TypeEnum.DIRECTORY,
                    children: [],
                    length: 0,
                });
                this.registerFolder(entries, subIndex, source, rootFolder, depth + 1);
            }
        }
        for (var _c = 0, _d = folder.subFolders(); _c < _d.length; _c++) {
            var subFolder = _d[_c];
            var subIndex = entries.length;
            entries[index].children.push(subIndex);
            entries.push({
                name: subFolder.name,
                type: TypeEnum.DIRECTORY,
                children: [],
                length: 0,
            });
            this.registerFolder(entries, subIndex, subFolder, rootFolder, depth + 1);
        }
    };
    MsgReader.prototype.fieldsRecipAndAttachmentProperties = function (parserConfig, documentProperty, fields) {
        var propertiesBinary = documentProperty.provider();
        var propertiesDs = new DataStream_1.default(propertiesBinary, 8, DataStream_1.default.LITTLE_ENDIAN);
        this.importPropertiesFromFile(parserConfig, propertiesDs, fields);
    };
    MsgReader.prototype.importPropertiesFromFile = function (parserConfig, propertiesDs, fields) {
        // See: [MS-OXMSG]: Outlook Item (.msg) File Format, 2.4 Property Stream
        // https://docs.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxmsg/20c1125f-043d-42d9-b1dc-cb9b7e5198ef
        var typeConverters = {
            0x0040: function (dataView) {
                var fileTime = dataView.getUint32(0, true) + (4294967296.0 * dataView.getUint32(4, true));
                return new Date(fileTimeToUnixEpoch(fileTime)).toUTCString();
            },
        };
        var _loop_2 = function () {
            var propertyTag = propertiesDs.readUint32();
            if (propertyTag === 0) {
                return "break";
            }
            var flags = propertiesDs.readUint32();
            var arr = propertiesDs.readUint8Array(8);
            parserConfig.propertyObserver(fields, propertyTag, arr);
            var fieldClass = (0, utils_1.toHex2)((propertyTag / 65536) & 0xFFFF);
            var fieldType = (0, utils_1.toHex2)(propertyTag & 0xFFFF);
            this_1.setDecodedFieldTo(parserConfig, fields, this_1.decodeField(fieldClass, fieldType, function () { return arr; }, parserConfig.ansiEncoding, true));
        };
        var this_1 = this;
        while (!propertiesDs.isEof()) {
            var state_1 = _loop_2();
            if (state_1 === "break")
                break;
        }
    };
    MsgReader.prototype.fieldsRootProperties = function (parserConfig, documentProperty, fields) {
        var propertiesBinary = documentProperty.provider();
        var propertiesDs = new DataStream_1.default(propertiesBinary, 32, DataStream_1.default.LITTLE_ENDIAN);
        this.importPropertiesFromFile(parserConfig, propertiesDs, fields);
    };
    MsgReader.prototype.fieldsDataDir = function (parserConfig, dirProperty, rootFolder, fields, subClass) {
        for (var _i = 0, _a = dirProperty.subFolders(); _i < _a.length; _i++) {
            var subFolder = _a[_i];
            this.fieldsDataDirInner(parserConfig, subFolder, rootFolder, fields);
        }
        for (var _b = 0, _c = dirProperty.fileNameSets(); _b < _c.length; _b++) {
            var fileSet = _c[_b];
            if (0) { }
            else if (fileSet.name.indexOf(const_1.default.MSG.FIELD.PREFIX.DOCUMENT) == 0) {
                this.fieldsDataDocument(parserConfig, fileSet, fields);
            }
            else if (fileSet.name === "__properties_version1.0") {
                if (subClass === "recip" || subClass === "attachment" || subClass === "sub") {
                    this.fieldsRecipAndAttachmentProperties(parserConfig, fileSet, fields);
                }
                else if (subClass === "root") {
                    this.fieldsRootProperties(parserConfig, fileSet, fields);
                }
            }
        }
    };
    MsgReader.prototype.fieldsNameIdDir = function (parserConfig, dirProperty, rootFolder, fields) {
        var guidTable = undefined;
        var stringTable = undefined;
        var entryTable = undefined;
        for (var _i = 0, _a = dirProperty.fileNameSets(); _i < _a.length; _i++) {
            var fileSet = _a[_i];
            if (0) { }
            else if (fileSet.name.indexOf(const_1.default.MSG.FIELD.PREFIX.DOCUMENT) == 0) {
                var value = fileSet.name.substring(12).toLowerCase();
                var fieldClass = value.substring(0, 4);
                var fieldType = value.substring(4, 8);
                if (0) { }
                else if (fieldClass === "0002" && fieldType === "0102") {
                    guidTable = fileSet.provider();
                }
                else if (fieldClass === "0003" && fieldType === "0102") {
                    entryTable = fileSet.provider();
                }
                else if (fieldClass === "0004" && fieldType === "0102") {
                    stringTable = fileSet.provider();
                }
            }
        }
        //console.log("%", guidTable, stringTable, entryTable);
        if (guidTable !== undefined && stringTable !== undefined && entryTable !== undefined) {
            var entries = (0, EntryStreamParser_1.parse)(entryTable);
            var stringReader = new DataStream_1.default(stringTable, 0, DataStream_1.default.LITTLE_ENDIAN);
            for (var _b = 0, entries_1 = entries; _b < entries_1.length; _b++) {
                var entry = entries_1[_b];
                if (entry.isStringProperty) {
                    stringReader.seek(entry.key);
                    var numTextBytes = stringReader.readUint32();
                    this.privatePidToKeyed[0x8000 | entry.propertyIndex] = {
                        useName: true,
                        name: stringReader.readUCS2String(numTextBytes / 2),
                    };
                }
                else {
                    this.privatePidToKeyed[0x8000 | entry.propertyIndex] = {
                        useName: false,
                        propertySet: (entry.guidIndex === 1) ? "00020328-00000-0000-C000-00000000046"
                            : (entry.guidIndex === 2) ? "00020329-00000-0000-C000-00000000046"
                                : (0, utils_1.msftUuidStringify)(guidTable, 16 * (entry.guidIndex - 3)),
                        propertyLid: entry.key,
                    };
                }
            }
            //console.log("@", this.privatePidToKeyed);
        }
    };
    /**
     * extract real fields
     */
    MsgReader.prototype.fieldsDataReader = function (parserConfig) {
        var fields = {
            dataType: "msg",
            attachments: [],
            recipients: []
        };
        this.fieldsDataDir(parserConfig, this.reader.rootFolder(), this.reader.rootFolder(), fields, "root");
        return fields;
    };
    /**
     * convert binary data to dictionary
     */
    MsgReader.prototype.parseMsgData = function (parserConfig) {
        this.reader.parse();
        return this.fieldsDataReader(parserConfig);
    };
    MsgReader.prototype.getFileData = function () {
        var _a, _b, _c;
        if (this.fieldsData === undefined) {
            if (!this.reader.isMSGFile()) {
                return {
                    dataType: null,
                    error: 'Unsupported file type!'
                };
            }
            this.innerMsgBurners = {};
            this.privatePidToKeyed = {};
            this.fieldsData = this.parseMsgData({
                propertyObserver: ((_a = this.parserConfig) === null || _a === void 0 ? void 0 : _a.propertyObserver) || (function () { }),
                includeRawProps: ((_b = this.parserConfig) === null || _b === void 0 ? void 0 : _b.includeRawProps) ? true : false,
                ansiEncoding: (0, utils_1.emptyToUndefined)((_c = this.parserConfig) === null || _c === void 0 ? void 0 : _c.ansiEncoding),
            });
        }
        return this.fieldsData;
    };
    /**
     * Reads an attachment content by key/ID
     *
     * @param attach
     * @returns The attachment for specific attachment key
     */
    MsgReader.prototype.getAttachment = function (attach) {
        var attachData = typeof attach === 'number' ? this.fieldsData.attachments[attach] : attach;
        if (attachData.innerMsgContent === true && typeof attachData.folderId === "number") {
            // embedded msg
            return { fileName: attachData.name + ".msg", content: this.innerMsgBurners[attachData.folderId]() };
        }
        else {
            // raw attachment file
            var fieldData = this.reader.readFileOf(attachData.dataId);
            return { fileName: attachData.fileName, content: fieldData };
        }
    };
    return MsgReader;
}());
exports.default = MsgReader;

    },
    "msgreader/Reader": function (module, exports, require) {
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Reader = exports.TypeEnum = void 0;
var DataStream_1 = __importDefault(require("./DataStream"));
var utils_1 = require("./utils");
var const_1 = __importDefault(require("./const"));
/**
 * `Object Type` in `2.6.1 Compound File Directory Entry`
 *
 * See also: [[MS-CFB]: Compound File Directory Entry | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/60fe8611-66c3-496b-b70d-a504c94c9ace)
 */
var TypeEnum;
(function (TypeEnum) {
    /**
     * `Storage Object`
     *
     * storage object: An object in a compound file that is analogous to a file system directory. The parent object of a storage object must be another storage object or the root storage object.
     *
     * See also:
     *
     * - [[MS-CFB]: Other Directory Entries | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/b37413bb-f3ef-4adc-b18e-29bddd62c26e)
     * - [[MS-CFB]: Glossary | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/59ccb2ef-1ce5-41e3-bc30-075dea759d0a#gt_c3ddf892-3f55-4561-8804-20325dbc8fba)
     */
    TypeEnum[TypeEnum["DIRECTORY"] = 1] = "DIRECTORY";
    /**
     * `Stream Object`
     *
     * - stream object: An object in a compound file that is analogous to a file system file. The parent object of a stream object must be a storage object or the root storage object.
     *
     * See also:
     * - [[MS-CFB]: Compound File User-Defined Data Sectors | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/b089deda-be20-4b4a-aad5-fbe68bb19672)
     * - [[MS-CFB]: Glossary | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/59ccb2ef-1ce5-41e3-bc30-075dea759d0a#gt_9f598e1c-0d65-4845-8f06-8d50f7a32fd5)
     */
    TypeEnum[TypeEnum["DOCUMENT"] = 2] = "DOCUMENT";
    /**
     * `Root Storage Object`
     *
     * - root storage object: A storage object in a compound file that must be accessed before any other storage objects and stream objects are referenced. It is the uppermost parent object in the storage object and stream object hierarchy.
     *
     * See also:
     * - [[MS-CFB]: Root Directory Entry | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/026fde6e-143d-41bf-a7da-c08b2130d50e)
     * - [[MS-CFB]: Glossary | Microsoft Docs](https://docs.microsoft.com/en-us/openspecs/windows_protocols/ms-cfb/59ccb2ef-1ce5-41e3-bc30-075dea759d0a#gt_d49237e3-04dd-4823-a0a5-5e23f750a5f4)
     */
    TypeEnum[TypeEnum["ROOT"] = 5] = "ROOT";
})(TypeEnum || (exports.TypeEnum = TypeEnum = {}));
/**
 * Original msg file (CFBF) reader which was implemented in MsgReader.
 */
var Reader = /** @class */ (function () {
    function Reader(arrayBuffer) {
        this.ds = new DataStream_1.default(arrayBuffer, 0, DataStream_1.default.LITTLE_ENDIAN);
        this.bigBlockSize = 0;
        this.bigBlockLength = 0;
        this.xBlockLength = 0;
        this.batCount = 0;
        this.propertyStart = 0;
        this.sbatStart = 0;
        this.sbatCount = 0;
        this.xbatStart = 0;
        this.xbatCount = 0;
        this.batData = [];
        this.sbatData = [];
        this.propertyData = [];
        this.bigBlockTable = [];
    }
    Reader.prototype.isMSGFile = function () {
        this.ds.seek(0);
        return (0, utils_1.arraysEqual)(const_1.default.FILE_HEADER, this.ds.readInt8Array(const_1.default.FILE_HEADER.length));
    };
    Reader.prototype.headerData = function () {
        this.bigBlockSize = this.ds.readByte(30) == const_1.default.MSG.L_BIG_BLOCK_MARK ? const_1.default.MSG.L_BIG_BLOCK_SIZE : const_1.default.MSG.S_BIG_BLOCK_SIZE;
        this.bigBlockLength = this.bigBlockSize / 4;
        // system data
        this.xBlockLength = this.bigBlockLength - 1;
        // header data
        this.batCount = this.ds.readInt(const_1.default.MSG.HEADER.BAT_COUNT_OFFSET);
        this.propertyStart = this.ds.readInt(const_1.default.MSG.HEADER.PROPERTY_START_OFFSET);
        this.sbatStart = this.ds.readInt(const_1.default.MSG.HEADER.SBAT_START_OFFSET);
        this.sbatCount = this.ds.readInt(const_1.default.MSG.HEADER.SBAT_COUNT_OFFSET);
        this.xbatStart = this.ds.readInt(const_1.default.MSG.HEADER.XBAT_START_OFFSET);
        this.xbatCount = this.ds.readInt(const_1.default.MSG.HEADER.XBAT_COUNT_OFFSET);
    };
    Reader.prototype.convertName = function (offset) {
        var nameLength = this.ds.readShort(offset + const_1.default.MSG.PROP.NAME_SIZE_OFFSET);
        if (nameLength < 1) {
            return '';
        }
        else {
            return this.ds.readStringAt(offset, nameLength / 2).split('\0')[0];
        }
    };
    Reader.prototype.convertProperty = function (offset) {
        return {
            type: this.ds.readByte(offset + const_1.default.MSG.PROP.TYPE_OFFSET),
            name: this.convertName(offset),
            // hierarchy
            previousProperty: this.ds.readInt(offset + const_1.default.MSG.PROP.PREVIOUS_PROPERTY_OFFSET),
            nextProperty: this.ds.readInt(offset + const_1.default.MSG.PROP.NEXT_PROPERTY_OFFSET),
            childProperty: this.ds.readInt(offset + const_1.default.MSG.PROP.CHILD_PROPERTY_OFFSET),
            // data offset
            startBlock: this.ds.readInt(offset + const_1.default.MSG.PROP.START_BLOCK_OFFSET),
            sizeBlock: this.ds.readInt(offset + const_1.default.MSG.PROP.SIZE_OFFSET),
        };
    };
    Reader.prototype.convertBlockToProperties = function (propertyBlockOffset, props) {
        var propertyCount = this.bigBlockSize / const_1.default.MSG.PROP.PROPERTY_SIZE;
        var propertyOffset = this.getBlockOffsetAt(propertyBlockOffset);
        for (var i = 0; i < propertyCount; i++) {
            if (this.ds.byteLength < propertyOffset + const_1.default.MSG.PROP.TYPE_OFFSET) {
                break;
            }
            var propertyType = this.ds.readByte(propertyOffset + const_1.default.MSG.PROP.TYPE_OFFSET);
            switch (propertyType) {
                case const_1.default.MSG.PROP.TYPE_ENUM.ROOT:
                case const_1.default.MSG.PROP.TYPE_ENUM.DIRECTORY:
                case const_1.default.MSG.PROP.TYPE_ENUM.DOCUMENT:
                    props.push(this.convertProperty(propertyOffset));
                    break;
                case const_1.default.MSG.PROP.TYPE_ENUM.UNALLOCATED:
                default:
                    props.push({
                        type: propertyType,
                        name: '',
                        previousProperty: -1,
                        nextProperty: -1,
                        childProperty: -1,
                        startBlock: 0,
                        sizeBlock: 0,
                    });
                    break;
            }
            propertyOffset += const_1.default.MSG.PROP.PROPERTY_SIZE;
        }
    };
    Reader.prototype.createPropertyHierarchy = function (props, nodeProperty) {
        if (!nodeProperty || nodeProperty.childProperty == const_1.default.MSG.PROP.NO_INDEX) {
            return;
        }
        nodeProperty.children = [];
        var visit = (0, utils_1.createVisitTester)(new Error("Cyclic property hierarchy detected"));
        var children = [{ currentMode: "walk", currentIndex: nodeProperty.childProperty }];
        while (children.length != 0) {
            var _a = children.pop() || (function () { throw Error(); })(), currentMode = _a.currentMode, currentIndex = _a.currentIndex;
            var current = props[currentIndex];
            if (currentMode === "push") {
                nodeProperty.children.push(currentIndex);
            }
            else {
                if (current.type == const_1.default.MSG.PROP.TYPE_ENUM.DIRECTORY) {
                    this.createPropertyHierarchy(props, current);
                }
                if (current.nextProperty != const_1.default.MSG.PROP.NO_INDEX) {
                    children.push({ currentMode: "walk", currentIndex: current.nextProperty, });
                }
                visit(currentIndex);
                children.push({ currentMode: "push", currentIndex: currentIndex, });
                if (current.previousProperty != const_1.default.MSG.PROP.NO_INDEX) {
                    children.push({ currentMode: "walk", currentIndex: current.previousProperty, });
                }
            }
        }
    };
    Reader.prototype.propertyDataReader = function (propertyStart) {
        var props = [];
        var visit = (0, utils_1.createVisitTester)(new Error("Cyclic property chain detected"));
        var currentOffset = propertyStart;
        while (currentOffset != const_1.default.MSG.END_OF_CHAIN) {
            visit(currentOffset);
            this.convertBlockToProperties(currentOffset, props);
            currentOffset = this.getNextBlock(currentOffset);
        }
        this.createPropertyHierarchy(props, props[0]);
        return props;
    };
    /**
     * Parse msg file.
     */
    Reader.prototype.parse = function () {
        this.headerData();
        this.batData = this.batDataReader();
        if (this.xbatCount > 0) {
            this.xbatDataReader();
        }
        this.sbatData = this.sbatDataReader();
        this.propertyData = this.propertyDataReader(this.propertyStart);
        this.bigBlockTable = this.readBigBlockTable();
    };
    Reader.prototype.batCountInHeader = function () {
        var maxBatsInHeader = (const_1.default.MSG.S_BIG_BLOCK_SIZE - const_1.default.MSG.HEADER.BAT_START_OFFSET) / 4;
        return Math.min(this.batCount, maxBatsInHeader);
    };
    Reader.prototype.batDataReader = function () {
        var result = new Array(this.batCountInHeader());
        this.ds.seek(const_1.default.MSG.HEADER.BAT_START_OFFSET);
        for (var i = 0; i < result.length; i++) {
            result[i] = this.ds.readInt32();
        }
        return result;
    };
    Reader.prototype.getBlockOffsetAt = function (offset) {
        return (offset + 1) * this.bigBlockSize;
    };
    Reader.prototype.getBlockAt = function (offset) {
        var startOffset = this.getBlockOffsetAt(offset);
        this.ds.seek(startOffset);
        return this.ds.readInt32Array(this.bigBlockLength);
    };
    Reader.prototype.getBlockValueAt = function (offset, index) {
        var startOffset = this.getBlockOffsetAt(offset);
        this.ds.seek(startOffset + 4 * index);
        return this.ds.readInt32();
    };
    Reader.prototype.getNextBlockInner = function (offset, blockOffsetData) {
        var currentBlock = Math.floor(offset / this.bigBlockLength);
        var currentBlockIndex = offset % this.bigBlockLength;
        var startBlockOffset = blockOffsetData[currentBlock];
        if (typeof startBlockOffset === "undefined") {
            return const_1.default.MSG.END_OF_CHAIN;
        }
        return this.getBlockValueAt(startBlockOffset, currentBlockIndex);
    };
    Reader.prototype.getNextBlock = function (offset) {
        return this.getNextBlockInner(offset, this.batData);
    };
    Reader.prototype.sbatDataReader = function () {
        var result = [];
        var startIndex = this.sbatStart;
        var visit = (0, utils_1.createVisitTester)(new Error("Cyclic small block chain detected"));
        for (var i = 0; i < this.sbatCount && startIndex && startIndex != const_1.default.MSG.END_OF_CHAIN; i++) {
            visit(startIndex);
            result.push(startIndex);
            startIndex = this.getNextBlock(startIndex);
        }
        return result;
    };
    Reader.prototype.xbatDataReader = function () {
        var batCount = this.batCountInHeader();
        var batCountTotal = this.batCount;
        var remainingBlocks = batCountTotal - batCount;
        var nextBlockAt = this.xbatStart;
        for (var i = 0; i < this.xbatCount; i++) {
            var xBatBlock = this.getBlockAt(nextBlockAt);
            var blocksToProcess = Math.min(remainingBlocks, this.xBlockLength);
            for (var j = 0; j < blocksToProcess; j++) {
                var blockStartAt = xBatBlock[j];
                if (blockStartAt == const_1.default.MSG.UNUSED_BLOCK || blockStartAt == const_1.default.MSG.END_OF_CHAIN) {
                    break;
                }
                this.batData.push(blockStartAt);
            }
            remainingBlocks -= blocksToProcess;
            nextBlockAt = xBatBlock[this.xBlockLength];
            if (nextBlockAt == const_1.default.MSG.UNUSED_BLOCK || nextBlockAt == const_1.default.MSG.END_OF_CHAIN) {
                break;
            }
        }
    };
    Reader.prototype.getNextBlockSmall = function (offset) {
        return this.getNextBlockInner(offset, this.sbatData);
    };
    Reader.prototype.getChainByBlockSmall = function (fieldProperty) {
        var blockChain = [];
        var visit = (0, utils_1.createVisitTester)(new Error("Cyclic small block chain detected"));
        var nextBlockSmall = fieldProperty.startBlock;
        while (nextBlockSmall != const_1.default.MSG.END_OF_CHAIN) {
            visit(nextBlockSmall);
            blockChain.push(nextBlockSmall);
            nextBlockSmall = this.getNextBlockSmall(nextBlockSmall);
        }
        return blockChain;
    };
    Reader.prototype.readBigBlockTable = function () {
        var rootProp = this.propertyData[0];
        var table = [];
        var visit = (0, utils_1.createVisitTester)(new Error("Cyclic big block chain detected"));
        var nextBlock = rootProp.startBlock;
        for (; nextBlock != const_1.default.MSG.END_OF_CHAIN;) {
            visit(nextBlock);
            table.push(nextBlock);
            nextBlock = this.getNextBlock(nextBlock);
        }
        return table;
    };
    Reader.prototype.readDataByBlockSmall = function (startBlock, blockSize, arr, dstOffset) {
        var byteOffset = startBlock * const_1.default.MSG.SMALL_BLOCK_SIZE;
        var bigBlockNumber = Math.floor(byteOffset / this.bigBlockSize);
        var bigBlockOffset = byteOffset % this.bigBlockSize;
        var nextBlock = this.bigBlockTable[bigBlockNumber];
        var blockStartOffset = this.getBlockOffsetAt(nextBlock);
        this.ds.seek(blockStartOffset + bigBlockOffset);
        return this.ds.readToUint8Array(blockSize, arr, dstOffset);
    };
    Reader.prototype.readChainDataByBlockSmall = function (fieldProperty, chain) {
        var resultData = new Uint8Array(fieldProperty.sizeBlock);
        for (var i = 0, idx = 0; i < chain.length; i++) {
            var readLen = (resultData.length < idx + const_1.default.MSG.SMALL_BLOCK_SIZE)
                ? resultData.length - idx
                : const_1.default.MSG.SMALL_BLOCK_SIZE;
            this.readDataByBlockSmall(chain[i], readLen, resultData, idx);
            idx += readLen;
        }
        return resultData;
    };
    Reader.prototype.readProperty = function (fieldProperty) {
        if (!fieldProperty.sizeBlock) {
            return new Uint8Array(0);
        }
        else if (fieldProperty.sizeBlock < const_1.default.MSG.BIG_BLOCK_MIN_DOC_SIZE) {
            var chain = this.getChainByBlockSmall(fieldProperty);
            if (chain.length == 1) {
                var resultData = new Uint8Array(fieldProperty.sizeBlock);
                this.readDataByBlockSmall(fieldProperty.startBlock, fieldProperty.sizeBlock, resultData, 0);
                return resultData;
            }
            else if (chain.length > 1) {
                return this.readChainDataByBlockSmall(fieldProperty, chain);
            }
            return new Uint8Array(0);
        }
        else {
            var nextBlock = fieldProperty.startBlock;
            var remaining = fieldProperty.sizeBlock;
            var position = 0;
            var visit = (0, utils_1.createVisitTester)(new Error("Cyclic big block chain detected"));
            var resultData = new Uint8Array(fieldProperty.sizeBlock);
            while (1 <= remaining) {
                var blockStartOffset = this.getBlockOffsetAt(nextBlock);
                this.ds.seek(blockStartOffset);
                var partSize = Math.min(remaining, this.bigBlockSize);
                var part = this.ds.readUint8Array(partSize);
                resultData.set(part, position);
                position += partSize;
                remaining -= partSize;
                visit(nextBlock);
                nextBlock = this.getNextBlock(nextBlock);
            }
            return resultData;
        }
    };
    /**
     * Get binary from document in CFBF.
     *
     * @param index entry index
     * @returns binary
     * @internal
     */
    Reader.prototype.readFileOf = function (index) {
        return this.readProperty(this.propertyData[index]);
    };
    Reader.prototype.folderOf = function (index) {
        var _this = this;
        var propertyData = this.propertyData;
        if (!propertyData) {
            return null;
        }
        var folder = propertyData[index];
        return {
            dataId: index,
            name: folder.name,
            fileNames: function () {
                var children = folder.children;
                if (children) {
                    return children
                        .map(function (subIndex) { return propertyData[subIndex]; })
                        .filter(function (it) { return it.type === TypeEnum.DOCUMENT; })
                        .map(function (it) { return it.name; });
                }
                return [];
            },
            fileNameSets: function () {
                var children = folder.children;
                if (children) {
                    return children
                        .map(function (subIndex) { return ({
                        subIndex: subIndex,
                        entry: propertyData[subIndex]
                    }); })
                        .filter(function (it) { return it.entry.type === TypeEnum.DOCUMENT; })
                        .map(function (it) { return ({
                        name: it.entry.name,
                        length: it.entry.sizeBlock,
                        dataId: it.subIndex,
                        provider: function () { return _this.readProperty(it.entry); },
                    }); });
                }
                return [];
            },
            subFolders: function () {
                var children = folder.children;
                if (children) {
                    return children
                        .filter(function (subIndex) { return propertyData[subIndex].type == TypeEnum.DIRECTORY; })
                        .map(function (subIndex) { return _this.folderOf(subIndex); })
                        .filter(function (it) { return it !== null; });
                }
                return [];
            },
            readFile: function (fileName) {
                var children = folder.children;
                if (children) {
                    for (var _i = 0, children_1 = children; _i < children_1.length; _i++) {
                        var subIndex = children_1[_i];
                        var file = propertyData[subIndex];
                        if (file && file.type === TypeEnum.DOCUMENT && file.name === fileName) {
                            return _this.readProperty(file);
                        }
                    }
                }
                return null;
            },
        };
    };
    /**
     * Get reader access to CFBF (valid after successful call of {@link parse}).
     *
     * @returns root folder
     */
    Reader.prototype.rootFolder = function () {
        return this.folderOf(0);
    };
    return Reader;
}());
exports.Reader = Reader;

    },
    "msgreader/TZDEFINITIONParser": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parse = parse;
var utils_1 = require("./utils");
var TZDEFINITION_FLAG_VALID_GUID = 1;
var TZDEFINITION_FLAG_VALID_KEYNAME = 2;
var TZRULE_FLAG_EFFECTIVE_TZREG = 2;
var TZRULE_FLAG_RECUR_CURRENT_TZREG = 1;
/**
 * @internal
 */
function parse(ds) {
    // About persisting TZDEFINITION to a stream to commit to a binary property
    // https://learn.microsoft.com/en-us/office/client-developer/outlook/auxiliary/about-persisting-tzdefinition-to-a-stream-to-commit-to-a-binary-property?redirectedfrom=MSDN
    var tz = { rules: [] };
    if (!ds.isEof()) {
        var bMajorVersion = ds.readUint8();
        if (bMajorVersion !== 2) {
            throw new Error("TZDEFINITION major version not supported");
        }
        var bMinorVersion = ds.readUint8();
        if (bMajorVersion < 1) {
            throw new Error("TZDEFINITION minor version not supported");
        }
        var cbHeader = ds.readUint16();
        var wFlags = ds.readUint16();
        if (wFlags & TZDEFINITION_FLAG_VALID_GUID) {
            ds.readInt32();
            ds.readInt32();
            ds.readInt32();
            ds.readInt32();
        }
        if (wFlags & TZDEFINITION_FLAG_VALID_KEYNAME) {
            var cchKeyName = ds.readUint16();
            tz.keyName = ds.readUCS2String(cchKeyName);
        }
        var cRules = ds.readUint16();
        ds.seek(4 + cbHeader);
        for (var x = 0; x < cRules; x++) {
            var bMajorVersion_1 = ds.readUint8();
            if (bMajorVersion_1 !== 2) {
                break;
            }
            var bMinorVersion_1 = ds.readUint8();
            if (bMajorVersion_1 < 1) {
                break;
            }
            var cbRule = ds.readUint16();
            var basePos = ds.position;
            var wFlags_1 = ds.readUint16();
            var stStart = (0, utils_1.readSystemTime)(ds);
            var lBias = ds.readInt32();
            var lStandardBias = ds.readInt32();
            var lDaylightBias = ds.readInt32();
            var stStandardDate = (0, utils_1.readTransitionSystemTime)(ds);
            var stDaylightDate = (0, utils_1.readTransitionSystemTime)(ds);
            var rule = Object.assign({}, {
                flags: wFlags_1,
                start: (stStart === null || stStart === void 0 ? void 0 : stStart.toUTCString()) || null,
                bias: lBias,
                standardBias: lStandardBias,
                daylightBias: lDaylightBias,
                standardDate: stStandardDate,
                daylightDate: stDaylightDate,
            });
            tz.rules.push(rule);
            ds.seek(basePos + cbRule);
        }
    }
    return tz;
}

    },
    "msgreader/TZREGParser": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parse = parse;
var utils_1 = require("./utils");
/**
 * @internal
 */
function parse(ds) {
    // PidLidTimeZoneStruct Canonical Property
    // https://learn.microsoft.com/en-us/office/client-developer/outlook/mapi/pidlidtimezonestruct-canonical-property
    if (!ds.isEof()) {
        var lBias = ds.readInt32();
        var lStandardBias = ds.readInt32();
        var lDaylightBias = ds.readInt32();
        var wStandardYear = ds.readUint16();
        var stStandardDate = (0, utils_1.readTransitionSystemTime)(ds);
        var wDaylightYear = ds.readUint16();
        var stDaylightDate = (0, utils_1.readTransitionSystemTime)(ds);
        return Object.assign({}, {
            bias: lBias,
            standardBias: lStandardBias,
            daylightBias: lDaylightBias,
            standardYear: wStandardYear,
            standardDate: stStandardDate,
            daylightYear: wDaylightYear,
            daylightDate: stDaylightDate,
        });
    }
    return null;
}

    },
    "msgreader/VerbStreamParser": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parse = parse;
/**
 * @internal
 */
function parse(ds) {
    // 2.2.1.74.1 VoteOption Structure
    // https://docs.microsoft.com/en-us/openspecs/exchange_server_protocols/ms-oxomsg/87488eff-3eec-4502-bc94-2368c04e3109
    var items = [];
    var count = 0;
    while (!ds.isEof()) {
        var version = ds.readUint16();
        if (version === 258) {
            count = ds.readUint16();
            var dummy1 = ds.readUint16();
            for (var index = 0; index < count; index += 1) {
                var VerbType = ds.readInt32();
                var DisplayNameCount = ds.readUint8();
                var DisplayName = ds.readString(DisplayNameCount);
                var MsgClsNameCount = ds.readUint8();
                var MsgClsName = ds.readString(MsgClsNameCount);
                var Internal1StringCount = ds.readUint8();
                var Internal1String = ds.readString(Internal1StringCount);
                var DisplayNameCountRepeat = ds.readUint8();
                var DisplayNameRepeat = ds.readString(DisplayNameCountRepeat);
                var Internal2 = ds.readInt32();
                var Internal3 = ds.readUint8();
                var fUseUSHeaders = ds.readInt32();
                var Internal4 = ds.readInt32();
                var SendBehavior = ds.readInt32();
                var Internal5 = ds.readInt32();
                var ID = ds.readInt32();
                var Internal6 = ds.readInt32();
                items.push({ VerbType: VerbType, DisplayName: DisplayName });
            }
        }
        else if (version === 260) {
            for (var index = 0; index < count; index += 1) {
                var DisplayNameCount = ds.readUint8();
                var DisplayName = ds.readUCS2String(DisplayNameCount);
                var DisplayNameCountRepeat = ds.readUint8();
                var DisplayNameRepeat = ds.readUCS2String(DisplayNameCountRepeat);
                items[index].DisplayName = DisplayName;
            }
        }
    }
    return items
        .filter(function (it) { return it.VerbType === 4; })
        .map(function (it) { return it.DisplayName; })
        .join(";");
}

    },
    "msgreader/const": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var utils_1 = require("./utils");
exports.default = {
    FILE_HEADER: (0, utils_1.uInt2int)([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]),
    MSG: {
        UNUSED_BLOCK: -1,
        END_OF_CHAIN: -2,
        S_BIG_BLOCK_SIZE: 0x0200,
        S_BIG_BLOCK_MARK: 9,
        L_BIG_BLOCK_SIZE: 0x1000,
        L_BIG_BLOCK_MARK: 12,
        SMALL_BLOCK_SIZE: 0x0040,
        BIG_BLOCK_MIN_DOC_SIZE: 0x1000,
        HEADER: {
            PROPERTY_START_OFFSET: 0x30,
            BAT_START_OFFSET: 0x4c,
            BAT_COUNT_OFFSET: 0x2C,
            SBAT_START_OFFSET: 0x3C,
            SBAT_COUNT_OFFSET: 0x40,
            XBAT_START_OFFSET: 0x44,
            XBAT_COUNT_OFFSET: 0x48
        },
        PROP: {
            NO_INDEX: -1,
            PROPERTY_SIZE: 0x0080,
            NAME_SIZE_OFFSET: 0x40,
            MAX_NAME_LENGTH: ( /*NAME_SIZE_OFFSET*/0x40 / 2) - 1,
            TYPE_OFFSET: 0x42,
            PREVIOUS_PROPERTY_OFFSET: 0x44,
            NEXT_PROPERTY_OFFSET: 0x48,
            CHILD_PROPERTY_OFFSET: 0x4C,
            START_BLOCK_OFFSET: 0x74,
            SIZE_OFFSET: 0x78,
            TYPE_ENUM: {
                UNALLOCATED: 0,
                DIRECTORY: 1,
                DOCUMENT: 2,
                ROOT: 5
            }
        },
        FIELD: {
            PREFIX: {
                ATTACHMENT: '__attach_version1.0',
                RECIPIENT: '__recip_version1.0',
                DOCUMENT: '__substg1.',
                NAMEID: '__nameid_version1.0'
            },
            // example (use fields as needed)
            NAME_MAPPING: {
                // email specific
                '001a': 'messageClass',
                '0037': 'subject',
                '0c1a': 'senderName',
                '0c1e': 'senderAddressType',
                '0c1f': 'senderEmail',
                '5d01': 'senderSmtpAddress',
                '5d02': 'sentRepresentingSmtpAddress',
                '5d0a': 'creatorSMTPAddress',
                '5d0b': 'lastModifierSMTPAddress',
                '1000': 'body',
                '007d': 'headers',
                '1009': 'compressedRtf',
                '3ffa': 'lastModifierName',
                '0039': 'clientSubmitTime',
                '0e06': 'messageDeliveryTime',
                '3fde': 'internetCodepage',
                '3ffd': 'messageCodepage',
                '3ff1': 'messageLocaleId',
                '0e07': 'messageFlags',
                '1035': 'messageId',
                '3fd9': 'preview',
                // attachment specific
                '3007': 'creationTime',
                '3008': 'lastModificationTime',
                '3703': 'extension',
                '3704': 'fileNameShort',
                '3707': 'fileName',
                '3712': 'pidContentId',
                '7ffe': 'attachmentHidden',
                '370e': 'attachMimeTag',
                // recipient specific
                '0c15': 'recipType',
                '3001': 'name',
                '3002': 'addressType',
                '3003': 'email',
                '39fe': 'smtpAddress',
                // contact specific
                '3a18': 'departmentName',
                '3a44': 'middleName',
                '3a05': 'generation',
                '3a11': 'surname',
                '3a27': 'addressCity',
                '3a16': 'companyName',
                '3a24': 'businessFaxNumber',
                '3a29': 'streetAddress',
                '3a51': 'businessHomePage',
                '3a06': 'givenName',
                '3a09': 'homeTelephoneNumber',
                '3a15': 'postalAddress',
                '3a17': 'title',
                '3a1c': 'mobileTelephoneNumber',
                '3a26': 'country',
                '3a28': 'stateOrProvince',
                '3a2a': 'postalCode',
                '3a45': 'displayNamePrefix',
                '0070': 'conversationTopic',
                '0e1d': 'normalizedSubject',
                '3a08': 'businessTelephoneNumber',
                '3a0d': 'location',
            },
            FULL_NAME_MAPPING: {
                '1013001f': 'bodyHtml',
                '10130102': 'html',
            },
            PIDLID_MAPPING: {
                // PSETID_Common
                "00062008-0000-0000-c000-000000000046": {
                    0x00008520: { id: "PidLidVerbStream", },
                    0x00008524: { id: "PidLidVerbResponse", dispid: "votingResponse", },
                    0x00008580: { id: "PidLidInternetAccountName", dispid: "inetAcctName", },
                },
                // PSETID_Appointment
                "00062002-0000-0000-c000-000000000046": {
                    0x0000820D: { id: "PidLidAppointmentStartWhole", dispid: "apptStartWhole", },
                    0x0000820E: { id: "PidLidAppointmentEndWhole", dispid: "apptEndWhole", },
                    0x00008235: { id: "PidLidClipStart", dispid: "clipStart", },
                    0x00008236: { id: "PidLidClipEnd", dispid: "clipEnd", },
                    0x00008233: { id: "PidLidTimeZoneStruct", dispid: "timeZoneStruct" },
                    0x00008234: { id: "PidLidTimeZoneDescription", dispid: "timeZoneDesc" },
                    0x0000825E: { id: "PidLidAppointmentTimeZoneDefinitionStartDisplay", dispid: "apptTZDefStartDisplay" },
                    0x0000825F: { id: "PidLidAppointmentTimeZoneDefinitionEndDisplay", dispid: "apptTZDefEndDisplay" },
                    0x00008260: { id: "PidLidAppointmentTimeZoneDefinitionRecur", dispid: "apptTZDefRecur" },
                    0x00008216: { id: "PidLidAppointmentRecur", dispid: "apptRecur" },
                    0x00008208: { id: "PidLidLocation", dispid: "apptLocation", },
                },
                // PSETID_Address
                "00062004-0000-0000-c000-000000000046": {
                    0x0000802c: { id: "dispidYomiFirstName", dispid: "yomiFirstName", },
                    0x00008083: { id: "dispidEmail1EmailAddress", dispid: "email1EmailAddress", },
                    0x0000802e: { id: "dispidYomiCompanyName", dispid: "yomiCompanyName", },
                    0x000080d2: { id: "PidLidFax3AddressType", dispid: "fax3AddrType", },
                    0x00008080: { id: "PidLidEmail1DisplayName", dispid: "email1DisplayName", },
                    0x00008084: { id: "PidLidEmail1OriginalDisplayName", dispid: "email1OriginalDisplayName", },
                    0x00008005: { id: "PidLidFileUnder", dispid: "fileUnder", },
                    0x0000802d: { id: "PidLidYomiLastName", dispid: "yomiLastName", },
                    0x000080b2: { id: "PidLidFax1AddressType", dispid: "fax1AddrType", },
                    0x000080c3: { id: "PidLidFax2EmailAddress", dispid: "fax2EmailAddress", },
                    0x00008046: { id: "PidLidWorkAddressCity", dispid: "workAddressCity", },
                    0x000080dd: { id: "PidLidAddressCountryCode", dispid: "addressCountryCode", },
                    0x000080c2: { id: "PidLidFax2AddressType", dispid: "fax2AddrType", },
                    0x000080c4: { id: "PidLidFax2OriginalDisplayName", dispid: "fax2OriginalDisplayName", },
                    0x00008048: { id: "PidLidWorkAddressPostalCode", dispid: "workAddressPostalCode", },
                    0x00008045: { id: "PidLidWorkAddressStreet", dispid: "workAddressStreet", },
                    0x00008047: { id: "PidLidWorkAddressState", dispid: "workAddressState", },
                    0x000080db: { id: "PidLidWorkAddressCountryCode", dispid: "workAddressCountryCode", },
                    0x00008049: { id: "PidLidWorkAddressCountry", dispid: "workAddressCountry", },
                    0x0000802b: { id: "PidLidHtml", dispid: "contactHtml", },
                    0x0000801b: { id: "PidLidWorkAddress", dispid: "workAddress", },
                    0x000080b4: { id: "PidLidFax1OriginalDisplayName", dispid: "fax1OriginalDisplayName", },
                    0x00008062: { id: "PidLidInstantMessagingAddress", dispid: "instMsg", },
                    0x00008010: { id: "PidLidDepartment", dispid: "department", },
                    0x000080b3: { id: "PidLidFax1EmailAddress", dispid: "fax1EmailAddress", },
                    0x000080d4: { id: "PidLidFax3OriginalDisplayName", dispid: "fax3OriginalDisplayName", },
                    0x000080d3: { id: "PidLidFax3EmailAddress", dispid: "fax3EmailAddress", },
                },
                // PSETID_Meeting
                "6ed8da90-450b-101b-98da-00aa003f1305": {
                    0x00000003: { id: "PidLidGlobalObjectId", dispid: "globalAppointmentID", },
                    0x00000028: { id: "PidLidOldLocation", dispid: "apptOldLocation", },
                },
            },
            CLASS_MAPPING: {
                ATTACHMENT_DATA: '3701'
            },
            TYPE_MAPPING: {
                '001e': 'string',
                '001f': 'unicode',
                '0040': 'time',
                '0102': 'binary',
                '0003': 'integer',
                '000b': 'boolean',
            },
            DIR_TYPE: {
                INNER_MSG: '000d'
            }
        }
    }
};

    },
    "msgreader/index": function (module, exports, require) {
"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
var MsgReader_1 = __importDefault(require("./MsgReader"));
__exportStar(require("./MsgReader"), exports);
exports.default = MsgReader_1.default;

    },
    "msgreader/utils": function (module, exports, require) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.arraysEqual = arraysEqual;
exports.uInt2int = uInt2int;
exports.toHexStr = toHexStr;
exports.toHex1 = toHex1;
exports.toHex2 = toHex2;
exports.toHex4 = toHex4;
exports.msftUuidStringify = msftUuidStringify;
exports.emptyToUndefined = emptyToUndefined;
exports.readSystemTime = readSystemTime;
exports.readTransitionSystemTime = readTransitionSystemTime;
exports.bin2HexUpper = bin2HexUpper;
exports.createVisitTester = createVisitTester;
/**
 * @internal
 */
function arraysEqual(a, b) {
    if (a === b)
        return true;
    if (a == null || b == null)
        return false;
    if (a.length != b.length)
        return false;
    for (var i = 0; i < a.length; i++) {
        if (a[i] !== b[i])
            return false;
    }
    return true;
}
/**
 * @internal
 */
function uInt2int(data) {
    var result = new Array(data.length);
    for (var i = 0; i < data.length; i++) {
        result[i] = data[i] << 24 >> 24;
    }
    return result;
}
/**
 * @internal
 */
function toHexStr(value, padding) {
    var text = "";
    while (value != 0) {
        text = "0123456789abcdef"[value & 15] + text;
        value >>= 4;
        text = "0123456789abcdef"[value & 15] + text;
        value >>= 4;
    }
    while (text.length < padding) {
        text = "0" + text;
    }
    return text;
}
var hex = "0123456789abcdef";
/**
 * byte to lower case hex string
 *
 * @internal
 */
function toHex1(value) {
    return hex[(value >> 4) & 15]
        + hex[(value) & 15];
}
/**
 * little uint16 to lower case hex string
 *
 * @internal
 */
function toHex2(value) {
    return hex[(value >> 12) & 15]
        + hex[(value >> 8) & 15]
        + hex[(value >> 4) & 15]
        + hex[(value) & 15];
}
/**
 * little uint32 to lower case hex string
 *
 * @internal
 */
function toHex4(value) {
    return hex[(value >> 28) & 15]
        + hex[(value >> 24) & 15]
        + hex[(value >> 20) & 15]
        + hex[(value >> 16) & 15]
        + hex[(value >> 12) & 15]
        + hex[(value >> 8) & 15]
        + hex[(value >> 4) & 15]
        + hex[(value) & 15];
}
/**
 * Variant 2 UUIDs, historically used in Microsoft's COM/OLE libraries,
 * use a mixed-endian format, whereby the first three components of the UUID are little-endian,
 * and the last two are big-endian.
 * For example, `00112233-4455-6677-8899-aabbccddeeff` is encoded as the bytes
 * `33 22 11 00 55 44 77 66 88 99 aa bb cc dd ee ff`.
 *
 * @see https://en.wikipedia.org/wiki/Universally_unique_identifier
 * @internal
 */
function msftUuidStringify(array, offset) {
    return ""
        + toHex1(array[offset + 3])
        + toHex1(array[offset + 2])
        + toHex1(array[offset + 1])
        + toHex1(array[offset + 0])
        + "-"
        + toHex1(array[offset + 5])
        + toHex1(array[offset + 4])
        + "-"
        + toHex1(array[offset + 7])
        + toHex1(array[offset + 6])
        + "-"
        + toHex1(array[offset + 8])
        + toHex1(array[offset + 9])
        + "-"
        + toHex1(array[offset + 10])
        + toHex1(array[offset + 11])
        + toHex1(array[offset + 12])
        + toHex1(array[offset + 13])
        + toHex1(array[offset + 14])
        + toHex1(array[offset + 15]);
}
/**
 * @internal
 */
function emptyToUndefined(text) {
    return (text === "") ? undefined : text;
}
/**
 * @internal
 */
function padNumber(value, maxLen) {
    var text = "" + value;
    while (text.length < maxLen) {
        text = '0' + text;
    }
    return text;
}
/**
 * @internal
 */
function readSystemTime(ds) {
    // SYSTEMTIME structure (minwinbase.h)
    // https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-systemtime
    var wYear = ds.readUint16();
    var wMonth = ds.readUint16();
    var wDayOfWeek = ds.readUint16();
    var wDay = ds.readUint16();
    var wHour = ds.readUint16();
    var wMinute = ds.readUint16();
    var wSecond = ds.readUint16();
    var wMilliseconds = ds.readUint16();
    var text = "".concat(padNumber(wYear, 4), "-").concat(padNumber(wMonth, 2), "-").concat(padNumber(wDay, 2), "T").concat(padNumber(wHour, 2), ":").concat(padNumber(wMinute, 2), ":").concat(padNumber(wSecond, 2), "Z");
    if (text === '0000-00-00T00:00:00Z') {
        return null;
    }
    else {
        return new Date(text);
    }
}
/**
 * @internal
 */
function readTransitionSystemTime(ds) {
    // SYSTEMTIME structure (minwinbase.h)
    // https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-systemtime
    var wYear = ds.readUint16();
    var wMonth = ds.readUint16();
    var wDayOfWeek = ds.readUint16();
    var wDay = ds.readUint16();
    var wHour = ds.readUint16();
    var wMinute = ds.readUint16();
    var wSecond = ds.readUint16();
    var wMilliseconds = ds.readUint16();
    return {
        year: wYear,
        month: wMonth,
        dayOfWeek: wDayOfWeek,
        day: wDay,
        hour: wHour,
        minute: wMinute,
    };
}
/**
 * @internal
 */
function bin2HexUpper(ds) {
    var text = "";
    while (!ds.isEof()) {
        text += toHex1(ds.readUint8());
    }
    return text.toUpperCase();
}
/**
 * @internal
 */
function createVisitTester(throwErrorOnDuplicate) {
    var set = new Set();
    return function (value) {
        if (set.has(value)) {
            throw throwErrorOnDuplicate;
        }
        else {
            set.add(value);
        }
    };
}

    },
  };
  var cache = {};
  function load(key) {
    if (cache[key]) return cache[key].exports;
    if (!definitions[key]) throw new Error('Missing module ' + key);
    var module = cache[key] = { exports: {} };
    definitions[key](module, module.exports, function (name) {
      if (name === 'iconv-lite') return iconv;
      return load(key.split('/')[0] + '/' + name.replace(/^\.\//, '').replace(/\.js$/, ''));
    });
    return module.exports;
  }
  window.MsgReader = load('msgreader/index').default;
  window.decompressRTF = load('decompressrtf/index').decompressRTF;
})();
