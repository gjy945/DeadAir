// 所有取样都来自扫描贴图。跨构件的潮线按世界高度，微表面按每块板自身的 UV。
export function weather(material, stains, depth, stone) {
  const encode = material.onBeforeCompile
  material.customProgramCacheKey = () => 'estate-relief-v1'
  material.onBeforeCompile = (shader) => {
    encode(shader)
    Object.assign(shader.uniforms, {
      relief: { value: material.bumpMap },
      aging: { value: stains },
      scaleUV: { value: depth },
      mineral: { value: Number(stone) },
    })
    shader.vertexShader =
      'varying vec3 estatePos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nestatePos=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 estatePos; uniform sampler2D relief,aging; uniform float scaleUV,mineral;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec2 tex=vMapUv, ddx=dFdx(tex), ddy=dFdy(tex);
      vec3 E=normalize(vViewPosition);
      vec3 N=normalize(vNormal);
      float range=length(vViewPosition);
      float fade=1.-smoothstep(3.,13.,range);
      if(fade>.001){
        mat3 basis=getTangentFrame(-vViewPosition,N,vMapUv);
        vec2 offset=vec2(dot(E,basis[0]),dot(E,basis[1]))*scaleUV*fade/max(.29,dot(E,N));
        vec2 start=tex+.5*offset;
        float last=1.;
        for(int k=0;k<=12;k++){
          float t=float(k)/12.;
          float gap=1.-t-textureGrad(relief,start-t*offset,ddx,ddy).r;
          if(gap<=0.){
            tex=start-(t-(1./12.)*(-gap)/max(.0001,last-gap))*offset;
            break;
          }
          last=gap;
        }
      }
      #define vMapUv tex
      #define vNormalMapUv tex
      #define vRoughnessMapUv tex
      #define vAoMapUv tex
      #define vMetalnessMapUv tex
      #include <map_fragment>
      vec2 wall=vec2(estatePos.x+estatePos.z,estatePos.y);
      float runoff=texture2D(aging,wall*vec2(.39,.042)).g;
      float growth=texture2D(aging,(estatePos.xz+vec2(.21,-.43)*estatePos.y)*.069).r;
      float pore=textureGrad(relief,tex,ddx,ddy).r;
      float tide=1.-smoothstep(.08, .28+growth*1.3,estatePos.y);
      float damp=clamp(.65*tide+.56*(1.-runoff)+.29*(growth-.48),0.,1.);
      diffuseColor.rgb*=mix(1.,clamp(.94+.57*(pore-.4),.61,1.17),fade);
      diffuseColor.rgb*=mix(vec3(1.12),vec3(.39,.45,.38),damp*mineral);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor*(1.-.36*damp*mineral)+.16*(pore-.45),.21,.99);
    `,
        )
  }
}

// 将 170 盏灯的脚下光斑写入路面。近处平滑交接给有阴影的聚光灯。
// 每格存光源的世界坐标和色温符号，亮度来自与猎犬共用的灯光信号。
export function distantLights(material, field, position, cell) {
  const render = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + '-street'
  material.onBeforeCompile = (shader) => {
    render(shader)
    shader.uniforms.streetField = { value: field }
    shader.fragmentShader =
      'uniform highp sampler2D streetField;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec2 groundPos=${position}.xz;
     vec4 lamp=texelFetch(streetField,ivec2(groundPos/${cell}),0);
     float strength=abs(lamp.z);
     vec3 tint=lamp.z>0.?vec3(1.,.45,.16):vec3(.4,.71,1.);
     float falloff=length(lamp.xy-groundPos);
     float cone=1.-smoothstep(.4,6.5,falloff);
     outgoingLight+=diffuseColor.rgb*tint*(strength*cone*1.45);
     #include <opaque_fragment>
   `,
      )
  }
}
