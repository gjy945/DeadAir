"""Keep GLB rendering inputs separate when Interchange rebuilds static meshes."""
import json
import struct


def split(blob,stems):
    # These are the baked, single-buffer models in Scans/Switchroom. Preserve
    # vertices, tangent space, transforms and slot order byte for byte. Only
    # buffer indices and offsets change. No image is decoded or recompressed.
    magic,version,size,n,chunk=struct.unpack_from("<4sIII4s",blob)
    length,bin_type=struct.unpack_from("<I4s",blob,20+n)
    if (magic,version,size,chunk,bin_type,length)!=(b"glTF",2,len(blob),b"JSON",b"BIN\0",len(blob)-28-n):
        raise ValueError("Bad switchroom glTF container")
    doc=json.loads(blob[20:20+n])
    if (len(doc["buffers"])!=1 or "uri" in doc["buffers"][0] or
            tuple(m["name"] for m in doc.get("materials",()))!=tuple(stems)):
        raise ValueError("Unrecognised switchroom mesh layout")
    data=memoryview(blob)[28+n:]
    def get(view):
        start=view.get("byteOffset",0)
        end=start+view["byteLength"]
        if view["buffer"]!=0 or not 0<=start<end<=len(data):
            raise ValueError("Bad switchroom buffer range")
        return data[start:end]
    if not stems:
        if doc.get("images"):raise ValueError("Unexpected embedded image")
        return blob,{}
    old=doc["bufferViews"]
    images={}; removed=set()
    for entry in doc.pop("images"):
        index=entry["bufferView"]
        bitmap=get(old[index])
        if entry["mimeType"]!="image/jpeg" or bitmap[:2]!=b"\xff\xd8":
            raise ValueError("Expected embedded JPEG")
        images[entry["name"]]=bitmap
        removed.add(index)
    if set(images)!={key+"_"+end+"_2k" for key in stems for end in ("diff","nor_gl","arm")}:
        raise ValueError("Missing switchroom PBR channel")
    doc.pop("samplers",None)
    doc.pop("textures")
    doc["materials"]=[{"name":name} for name in stems]
    remap={}
    packed=bytearray()
    doc["bufferViews"]=[]
    for i,view in enumerate(old):
        if i in removed:continue
        remap[i]=len(remap)
        doc["bufferViews"].append(dict(view,byteOffset=len(packed)))
        packed.extend(get(view))
        packed.extend(b"\0"*(-len(packed)%4))
    for accessor in doc["accessors"]:
        accessor["bufferView"]=remap[accessor["bufferView"]]
    doc["buffers"][0]["byteLength"]=len(packed)
    header=json.dumps(doc,separators=(",",":")).encode()
    header+=b" "*(-len(header)%4)
    out=struct.pack("<4sIII4s",magic,2,28+len(header)+len(packed),len(header),chunk)
    return out+header+struct.pack("<I4s",len(packed),bin_type)+packed,images
