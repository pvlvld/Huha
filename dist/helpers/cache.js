"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
var node_cache_1 = __importDefault(require("node-cache"));
var memoryCache = new node_cache_1.default({
    stdTTL: 300,
    checkperiod: 10,
    maxKeys: 100,
});
exports.default = memoryCache;
